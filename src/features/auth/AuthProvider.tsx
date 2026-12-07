import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import { normalizeEmail } from './validation';

type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

type AuthContextValue = {
  status: AuthStatus;
  session: Session | null;
  /** Sends a 6-digit code by email. Throws the supabase-js error on failure. */
  requestCode: (email: string) => Promise<void>;
  /** Verifies the code and signs in. Throws the supabase-js error on failure. */
  verifyCode: (email: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ client, children }: { client: SupabaseClient; children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    client.auth
      .getSession()
      .then(({ data }) => {
        if (active) setSession(data.session);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });

    const { data } = client.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoaded(true);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [client]);

  // Native apps should refresh tokens only while in the foreground (supabase-js guidance).
  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (AppState.currentState === 'active') client.auth.startAutoRefresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        client.auth.startAutoRefresh();
      } else {
        client.auth.stopAutoRefresh();
      }
    });
    return () => subscription.remove();
  }, [client]);

  const requestCode = useCallback(
    async (email: string) => {
      const { error } = await client.auth.signInWithOtp({
        email: normalizeEmail(email),
        options: { shouldCreateUser: true },
      });
      if (error) throw error;
    },
    [client],
  );

  const verifyCode = useCallback(
    async (email: string, code: string) => {
      const { error } = await client.auth.verifyOtp({
        email: normalizeEmail(email),
        token: code,
        type: 'email',
      });
      if (error) throw error;
    },
    [client],
  );

  const signOut = useCallback(async () => {
    // scope "local": end this device's session even when offline.
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) throw error;
  }, [client]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status: !loaded ? 'loading' : session ? 'signedIn' : 'signedOut',
      session,
      requestCode,
      verifyCode,
      signOut,
    }),
    [loaded, session, requestCode, verifyCode, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (value === null) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
