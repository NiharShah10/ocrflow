const { createClient } = require('@supabase/supabase-js');
const env = require('./env');

const serverAuthOptions = {
  persistSession: false,
  autoRefreshToken: false,
  detectSessionInUrl: false
};

const isSupabaseConfigured = Boolean(
  env.supabaseUrl && env.supabaseAnonKey
);

// Used for verifying user JWTs via supabase.auth.getUser(token)
const supabase = isSupabaseConfigured
  ? createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: serverAuthOptions
    })
  : null;

// Creates a per-request client scoped to the verified user's JWT so RLS applies
function createUserSupabaseClient(accessToken) {
  if (!isSupabaseConfigured) {
    const error = new Error('Supabase environment variables are not configured');
    error.statusCode = 500;
    throw error;
  }

  return createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: serverAuthOptions,
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  });
}

module.exports = {
  supabase,
  isSupabaseConfigured,
  createUserSupabaseClient
};
