-- StudentKit Supabase Cloud Sync & 2-Month Inactivity Cleanup Schema
-- Run in your Supabase project SQL Editor (free-tier compatible).

create extension if not exists pgcrypto;

create table if not exists public.student_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  student_name text not null default 'Student',
  institution text default '',
  course text default '',
  semester text default '',
  last_active_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '2 months'),
  reminder_14d_sent boolean not null default false,
  reminder_7d_sent boolean not null default false,
  reminder_1d_sent boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.student_sync_snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  schema_version integer not null default 1,
  payload jsonb not null default '{}'::jsonb,
  client_updated_at timestamptz not null default now(),
  server_updated_at timestamptz not null default now()
);

alter table public.student_profiles enable row level security;
alter table public.student_sync_snapshots enable row level security;

create policy "Users can view own profile"
  on public.student_profiles for select
  using (auth.uid() = user_id);

create policy "Users can upsert own profile"
  on public.student_profiles for insert
  with check (auth.uid() = user_id);

create policy "Users can update own profile"
  on public.student_profiles for update
  using (auth.uid() = user_id);

create policy "Users can delete own profile"
  on public.student_profiles for delete
  using (auth.uid() = user_id);

create policy "Users can view own sync snapshot"
  on public.student_sync_snapshots for select
  using (auth.uid() = user_id);

create policy "Users can upsert own sync snapshot"
  on public.student_sync_snapshots for insert
  with check (auth.uid() = user_id);

create policy "Users can update own sync snapshot"
  on public.student_sync_snapshots for update
  using (auth.uid() = user_id);

create policy "Users can delete own sync snapshot"
  on public.student_sync_snapshots for delete
  using (auth.uid() = user_id);

-- Enforce expiration before returning snapshot and update genuine foreground activity.
create or replace function public.touch_student_activity(p_user_id uuid)
returns table (expired boolean, last_active_at timestamptz, expires_at timestamptz)
language plpgsql
security definer
as $$
declare
  v_expires timestamptz;
  v_now timestamptz := now();
begin
  if auth.uid() is distinct from p_user_id then
    raise exception 'Unauthorized';
  end if;

  select sp.expires_at into v_expires
  from public.student_profiles sp
  where sp.user_id = p_user_id;

  if v_expires is not null and v_now >= v_expires then
    delete from public.student_sync_snapshots where user_id = p_user_id;
    update public.student_profiles
      set last_active_at = v_now,
          expires_at = v_now + interval '2 months',
          reminder_14d_sent = false,
          reminder_7d_sent = false,
          reminder_1d_sent = false,
          updated_at = v_now
      where user_id = p_user_id;
    return query select true, v_now, v_now + interval '2 months';
    return;
  end if;

  insert into public.student_profiles (user_id, last_active_at, expires_at, updated_at)
  values (p_user_id, v_now, v_now + interval '2 months', v_now)
  on conflict (user_id) do update
    set last_active_at = v_now,
        expires_at = v_now + interval '2 months',
        reminder_14d_sent = false,
        reminder_7d_sent = false,
        reminder_1d_sent = false,
        updated_at = v_now;

  return query select false, v_now, v_now + interval '2 months';
end;
$$;

-- Scheduled server-side cleanup function for expired inactive accounts.
-- Retains minimal auth identity row while purging student workspace content.
create or replace function public.cleanup_expired_student_data()
returns integer
language plpgsql
security definer
as $$
declare
  v_count integer;
begin
  with expired_users as (
    select user_id
    from public.student_profiles
    where expires_at <= now()
  )
  delete from public.student_sync_snapshots s
  using expired_users e
  where s.user_id = e.user_id;

  get diagnostics v_count = row_count;

  update public.student_profiles
    set student_name = 'Student',
        institution = '',
        course = '',
        semester = '',
        reminder_14d_sent = false,
        reminder_7d_sent = false,
        reminder_1d_sent = false,
        updated_at = now()
    where expires_at <= now();

  return v_count;
end;
$$;

-- Optional: Enable pg_cron in Supabase Dashboard -> Database -> Extensions, then run:
-- select cron.schedule('studentkit-inactivity-cleanup', '0 3 * * *', $$select public.cleanup_expired_student_data();$$);
