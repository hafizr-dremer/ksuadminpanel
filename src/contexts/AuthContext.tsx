import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { isSupabaseConfigured, supabase } from '@/integrations/supabase/client';

// Infer types from supabase client to avoid import issues
type User = Awaited<ReturnType<typeof supabase.auth.getUser>>['data']['user'];
type Session = Awaited<ReturnType<typeof supabase.auth.getSession>>['data']['session'];

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isAdmin: boolean;
  isManager: boolean;
  isStaff: boolean;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isManager, setIsManager] = useState(false);
  const [isStaff, setIsStaff] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        setTimeout(() => {
          checkStaffRole();
        }, 0);
      } else {
        setIsAdmin(false);
        setIsManager(false);
        setIsStaff(false);
        setIsLoading(false);
      }
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        checkStaffRole();
      } else {
        setIsLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const checkStaffRole = async () => {
    try {
      const { data: adminRole, error: adminError } = await supabase.rpc('is_admin');
      if (adminError) {
        console.error('Error checking admin role:', adminError);
        setIsAdmin(false);
        setIsManager(false);
        setIsStaff(false);
      } else {
        if (adminRole === true) {
          setIsAdmin(true);
          setIsManager(false);
          setIsStaff(false);
          return;
        }

        const { data: managerRole, error: managerError } = await supabase.rpc('is_manager');
        if (managerError) {
          console.error('Error checking manager role:', managerError);
        }
        if (managerRole === true) {
          setIsAdmin(false);
          setIsManager(true);
          setIsStaff(false);
          return;
        }

        const { data: staffRole, error: staffError } = await supabase.rpc('is_staff');
        if (staffError) {
          console.error('Error checking staff role:', staffError);
        }
        setIsAdmin(false);
        setIsManager(false);
        setIsStaff(staffRole === true);
      }
    } catch (err) {
      console.error('Error checking admin role:', err);
      setIsAdmin(false);
      setIsManager(false);
      setIsStaff(false);
    } finally {
      setIsLoading(false);
    }
  };

  const signIn = async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      return { error: new Error('Supabase is not configured. Set replacement project credentials in .env.') };
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error };
  };

  const signUp = async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      return { error: new Error('Supabase is not configured. Set replacement project credentials in .env.') };
    }

    const redirectUrl = `${window.location.origin}/`;
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: redirectUrl }
    });
    return { error };
  };

  const signOut = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setSession(null);
    setIsAdmin(false);
    setIsManager(false);
    setIsStaff(false);
  };

  return (
    <AuthContext.Provider value={{ user, session, isAdmin, isManager, isStaff, isLoading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
