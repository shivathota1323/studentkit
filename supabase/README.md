# Optional Supabase Backend Setup (Free Tier)

StudentKit runs 100% offline-first in **Guest Mode** (IndexedDB) with zero backend required.
If you want optional cross-device sync, Google/Email sign-in, and server-side 2-month inactivity cleanup:

1. Create a free project at https://supabase.com.
2. Open **SQL Editor** and run `supabase/schema.sql`.
3. Under **Database -> Extensions**, enable `pg_cron` and schedule `select public.cleanup_expired_student_data();` daily.
4. Under **Authentication -> Providers**, enable **Email** and optionally **Google** OAuth.
5. Copy `.env.example` to `.env` (or configure Vercel/Netlify environment variables):
   - `VITE_SUPABASE_URL=your-project-url`
   - `VITE_SUPABASE_ANON_KEY=your-anon-key`
6. Rebuild (`npm run build`). StudentKit automatically detects the configured keys and enables Sign In & Cloud Sync without exposing any service-role keys.
