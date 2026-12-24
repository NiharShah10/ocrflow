import {
  createContext,
  useContext,
  useEffect,
  useState
} from 'react';

import { supabase } from '../services/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {

  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {

    let mounted = true;

    // Listen for authentication changes
    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange(
      (_event, currentSession) => {

        if (mounted) {
          setSession(currentSession);
          setUser(currentSession?.user ?? null);
          setLoading(false);
        }

      }
    );

    // Restore existing session
    supabase.auth.getSession().then(({ data, error }) => {

      if (!mounted) return;

      if (error) {
        console.error('Session error:', error);
      }

      setSession(data.session);
      setUser(data.session?.user ?? null);
      setLoading(false);

    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };

  }, []);

  // Login function
  const login = async (email, password) => {

    const { data, error } =
      await supabase.auth.signInWithPassword({
        email,
        password
      });

    return { data, error };
  };

  // Registration function
  const register = async (email, password) => {

    const { data, error } =
      await supabase.auth.signUp({
        email,
        password
      });

    return { data, error };
  };

  // Logout function
  const logout = async () => {

    const { error } = await supabase.auth.signOut();

    return { error };
  };

  const value = {
    user,
    session,
    loading,
    login,
    register,
    logout
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

// Custom hook
export function useAuth() {
  return useContext(AuthContext);
}