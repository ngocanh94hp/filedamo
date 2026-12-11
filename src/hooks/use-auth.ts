import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase.ts';

/** Supabase Auth session; authorization is checked separately by AdminGate RPC. */
export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  useEffect(() => {
    let mounted = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (mounted) { setUser(data.user); setIsLoading(false); }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) { setUser(session?.user ?? null); setIsLoading(false); }
    });
    return () => { mounted = false; subscription.unsubscribe(); };
  }, []);
  return { user, isLoading, isAuthenticated: !!user, signOut: () => supabase.auth.signOut() };
}
export const useUser = useAuth;
