import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // undefined = still restoring the session, null = logged out
  const [session, setSession] = useState(undefined);
  const [result, setResult] = useState(null);
  const userId = session?.user?.id;

  useEffect(() => {
    // Do not call other supabase methods inside this callback: it can deadlock.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId) {
      setResult(null);
      return undefined;
    }
    let active = true;
    supabase
      .from('profiles')
      .select('id, full_name, role, department_id, departments(name)')
      .eq('id', userId)
      .single()
      .then(({ data, error }) => {
        if (active) setResult({ userId, profile: data, error });
      });
    return () => {
      active = false;
    };
  }, [userId]);

  // Ends the session in this browser only; other devices stay logged in.
  // The local session is removed even if the server cannot be reached.
  async function signOut() {
    await supabase.auth.signOut({ scope: 'local' });
  }

  const current = result && result.userId === userId ? result : null;

  return (
    <AuthContext.Provider
      value={{
        session: session ?? null,
        loading: session === undefined,
        profile: current?.profile ?? null,
        profileError: current?.error ?? null,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
