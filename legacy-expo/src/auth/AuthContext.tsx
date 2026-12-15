import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Network from 'expo-network';
import { AuthCredentials, AuthSession, AuthUser } from '../types/auth';
import { AuthService } from '../services/authService';
import { SyncEvents } from '../services/syncEvents';
import { SyncService } from '../services/syncService';

interface AuthContextValue {
  user: AuthUser | null;
  session: AuthSession | null;
  loading: boolean;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'offline' | 'conflict';
  syncMessage: string;
  pendingSyncCount: number;
  conflictCount: number;
  signIn(credentials: AuthCredentials): Promise<void>;
  register(credentials: AuthCredentials): Promise<void>;
  signOut(): Promise<void>;
  syncNow(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<AuthContextValue['syncStatus']>('idle');
  const [syncMessage, setSyncMessage] = useState('');
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [conflictCount, setConflictCount] = useState(0);
  const sessionRef = useRef<AuthSession | null>(null);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const syncNow = useCallback(async () => {
    const active = sessionRef.current;
    if (!active) return;
    setSyncStatus('syncing');
    setSyncMessage('Syncing your data…');
    try {
      const refreshed = await AuthService.restoreSession();
      if (!refreshed) {
        setSession(null);
        setSyncStatus('idle');
        return;
      }
      if (refreshed.accessToken !== active.accessToken) setSession(refreshed);
      const result = await SyncService.syncNow(refreshed);
      setPendingSyncCount(result.pending);
      setConflictCount(await SyncService.getConflictCount());
      setSyncStatus(result.conflicts > 0 ? 'conflict' : 'synced');
      setSyncMessage(result.conflicts > 0
        ? `${result.conflicts} change${result.conflicts === 1 ? '' : 's'} need review.`
        : result.pending > 0 ? `${result.pending} change${result.pending === 1 ? '' : 's'} waiting for connection.` : 'Everything is up to date.');
    } catch (error) {
      setPendingSyncCount(await SyncService.getPendingCount().catch(() => 0));
      setConflictCount(await SyncService.getConflictCount().catch(() => 0));
      setSyncStatus('offline');
      setSyncMessage(error instanceof Error ? error.message : 'Sync could not finish. Your local data is safe.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    AuthService.restoreSession()
      .then((restored) => {
        if (active) setSession(restored);
      })
      .catch((error) => console.warn('Could not restore NumCrunch session:', error))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    const timer = setTimeout(() => { void syncNow(); }, 0);
    return () => clearTimeout(timer);
  }, [session, syncNow]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = SyncEvents.subscribe(() => {
      if (!sessionRef.current) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { void syncNow(); }, 1200);
    });
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && sessionRef.current) void syncNow();
    });
    const networkSubscription = Network.addNetworkStateListener((state) => {
      if (state.isConnected && state.isInternetReachable !== false && sessionRef.current) void syncNow();
    });
    return () => {
      unsubscribe();
      appStateSubscription.remove();
      networkSubscription.remove();
      if (timer) clearTimeout(timer);
    };
  }, [syncNow]);

  const signIn = useCallback(async (credentials: AuthCredentials) => {
    const next = await AuthService.signIn(credentials);
    setSession(next);
  }, []);

  const register = useCallback(async (credentials: AuthCredentials) => {
    const next = await AuthService.register(credentials);
    setSession(next);
  }, []);

  const signOut = useCallback(async () => {
    setSession(null);
    await AuthService.signOut();
  }, []);

  const value = useMemo(() => ({
    user: session?.user ?? null,
    session,
    loading,
    syncStatus,
    syncMessage,
    pendingSyncCount,
    conflictCount,
    signIn,
    register,
    signOut,
    syncNow,
  }), [session, loading, syncStatus, syncMessage, pendingSyncCount, conflictCount, signIn, register, signOut, syncNow]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider.');
  return value;
}
