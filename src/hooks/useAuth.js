import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

// Tracks the Supabase session and whether the signed-in user is a Super Admin.
// The admin check is a UX convenience only: every write is re-checked by the
// database (RLS policies / is_admin() inside each function).
export function useAuth() {
  const [session, setSession] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const checkAdmin = useCallback(async (s) => {
    if (!s) {
      setIsAdmin(false);
      return;
    }
    const { data, error } = await supabase.rpc('is_admin');
    setIsAdmin(!error && data === true);
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      await checkAdmin(data.session);
      if (active) setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      // Defer to avoid calling Supabase inside the auth callback.
      setTimeout(() => checkAdmin(s), 0);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [checkAdmin]);

  const signIn = (email, password) => supabase.auth.signInWithPassword({ email, password });
  const signOut = () => supabase.auth.signOut();

  return { session, isAdmin, loading, signIn, signOut, recheck: () => checkAdmin(session) };
}
