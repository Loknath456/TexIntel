import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { User, Session } from '@supabase/supabase-js';

export const useAdminAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let generation = 0;
    let timer: ReturnType<typeof setTimeout>;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      const request = ++generation;
      clearTimeout(timer);
      setSession(next);
      setUser(next?.user ?? null);
      setIsAdmin(false);
      setLoading(Boolean(next?.user));
      if (!next?.user) return;
      const id = next.user.id;
      timer = setTimeout(async () => {
        try {
          const [role, profile] = await Promise.all([
            supabase.from('user_roles').select('role').eq('user_id', id).eq('role', 'admin').maybeSingle(),
            supabase.from('profiles').select('is_disabled').eq('user_id', id).maybeSingle(),
          ]);
          if (request === generation) setIsAdmin(!role.error && !!role.data && !profile.error && profile.data?.is_disabled === false);
        } catch {
          if (request === generation) setIsAdmin(false);
        } finally {
          if (request === generation) setLoading(false);
        }
      }, 0);
    });
    return () => { generation++; clearTimeout(timer); subscription.unsubscribe(); };
  }, []);
  return { user, session, isAdmin, loading };
};
