import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { getSupabaseClient, isCloudConfigured } from '@/services/supabaseClient';
import {
  clearAllWorkspaceData,
  exportAllDataAsBackup,
  restoreFromBackup,
} from '@/db/database';
import type { StudentKitBackup } from '@/types';
import { validateBackupPayload } from '@/utils/backup';

export type SyncIndicatorState =
  | 'local-only'
  | 'saving'
  | 'syncing'
  | 'synced'
  | 'offline-pending'
  | 'error';

interface AuthContextValue {
  cloudConfigured: boolean;
  user: User | null;
  loading: boolean;
  syncState: SyncIndicatorState;
  lastSyncedAt: string | null;
  cloudExpiresAt: string | null;
  pendingSync: boolean;
  signInWithEmail: (email: string, password: string) => Promise<{ error?: string }>;
  signUpWithEmail: (email: string, password: string, name: string) => Promise<{ error?: string }>;
  signInWithGoogle: () => Promise<{ error?: string }>;
  signOut: (keepLocalCopy?: boolean) => Promise<void>;
  deleteAccount: () => Promise<{ error?: string }>;
  syncNow: () => Promise<void>;
  pullCloudSnapshot: () => Promise<{ found: boolean; expired: boolean }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(isCloudConfigured);
  const [syncState, setSyncState] = useState<SyncIndicatorState>(
    isCloudConfigured ? 'synced' : 'local-only',
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [cloudExpiresAt, setCloudExpiresAt] = useState<string | null>(null);
  const [pendingSync, setPendingSync] = useState(false);

  const supabase = getSupabaseClient();

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setUser(data.session?.user ?? null);
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [supabase]);

  const pullCloudSnapshot = useCallback(async () => {
    if (!supabase || !user) return { found: false, expired: false };
    setSyncState('syncing');
    try {
      // Enforce server-side 2-month inactivity expiration before pulling
      const { data: touchData, error: touchErr } = await supabase.rpc('touch_student_activity', {
        p_user_id: user.id,
      });
      if (touchErr) throw touchErr;

      const row = Array.isArray(touchData) ? touchData[0] : touchData;
      if (row?.expires_at) setCloudExpiresAt(row.expires_at);

      if (row?.expired) {
        await clearAllWorkspaceData(false);
        setSyncState('synced');
        return { found: false, expired: true };
      }

      const { data: snap, error: snapErr } = await supabase
        .from('student_sync_snapshots')
        .select('payload, server_updated_at')
        .eq('user_id', user.id)
        .maybeSingle();

      if (snapErr) throw snapErr;

      if (snap?.payload) {
        const validation = validateBackupPayload(snap.payload);
        if (validation.valid && validation.backup) {
          await restoreFromBackup(validation.backup);
          setLastSyncedAt(snap.server_updated_at);
          setSyncState('synced');
          return { found: true, expired: false };
        }
      }
      setSyncState('synced');
      return { found: false, expired: false };
    } catch {
      setSyncState(navigator.onLine ? 'error' : 'offline-pending');
      return { found: false, expired: false };
    }
  }, [supabase, user]);

  const syncNow = useCallback(async () => {
    if (!supabase || !user) {
      setSyncState('local-only');
      return;
    }
    if (!navigator.onLine) {
      setPendingSync(true);
      setSyncState('offline-pending');
      return;
    }

    setSyncState('syncing');
    try {
      const backup: StudentKitBackup = await exportAllDataAsBackup();
      // Respect user opt-in for resumes & expenses
      const sanitized: StudentKitBackup = {
        ...backup,
        data: {
          ...backup.data,
          resumes: backup.data.preferences.syncResumesToCloud ? backup.data.resumes : [],
          transactions: backup.data.preferences.syncExpensesToCloud ? backup.data.transactions : [],
        },
      };

      const { error } = await supabase.from('student_sync_snapshots').upsert({
        user_id: user.id,
        schema_version: sanitized.schemaVersion,
        payload: sanitized,
        client_updated_at: new Date().toISOString(),
        server_updated_at: new Date().toISOString(),
      });

      if (error) throw error;

      const { data: touchData } = await supabase.rpc('touch_student_activity', {
        p_user_id: user.id,
      });
      const row = Array.isArray(touchData) ? touchData[0] : touchData;
      if (row?.expires_at) setCloudExpiresAt(row.expires_at);

      setPendingSync(false);
      setLastSyncedAt(new Date().toISOString());
      setSyncState('synced');
    } catch {
      setPendingSync(true);
      setSyncState('error');
    }
  }, [supabase, user]);

  useEffect(() => {
    const onOnline = () => {
      if (pendingSync && user) {
        void syncNow();
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [pendingSync, syncNow, user]);

  const signInWithEmail = async (email: string, password: string) => {
    if (!supabase) return { error: 'Cloud authentication is not configured on this deployment.' };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? { error: error.message } : {};
  };

  const signUpWithEmail = async (email: string, password: string, name: string) => {
    if (!supabase) return { error: 'Cloud authentication is not configured on this deployment.' };
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: name } },
    });
    return error ? { error: error.message } : {};
  };

  const signInWithGoogle = async () => {
    if (!supabase) return { error: 'Cloud authentication is not configured on this deployment.' };
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + window.location.pathname },
    });
    return error ? { error: error.message } : {};
  };

  const signOut = async (keepLocalCopy = false) => {
    if (!supabase) return;
    await supabase.auth.signOut();
    if (!keepLocalCopy) {
      await clearAllWorkspaceData(true);
    }
    setUser(null);
    setLastSyncedAt(null);
    setCloudExpiresAt(null);
    setSyncState('local-only');
  };

  const deleteAccount = async () => {
    if (!supabase || !user) return { error: 'Not signed in.' };
    try {
      await supabase.from('student_sync_snapshots').delete().eq('user_id', user.id);
      await supabase.from('student_profiles').delete().eq('user_id', user.id);
      await supabase.auth.signOut();
      await clearAllWorkspaceData(true);
      setUser(null);
      return {};
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Failed to clear cloud profile' };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        cloudConfigured: isCloudConfigured,
        user,
        loading,
        syncState,
        lastSyncedAt,
        cloudExpiresAt,
        pendingSync,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        signOut,
        deleteAccount,
        syncNow,
        pullCloudSnapshot,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
