const {
  supabase,
  isSupabaseConfigured,
  createUserSupabaseClient
} = require('../config/supabase');

async function requireAuth(req, res, next) {
  try {
    if (!isSupabaseConfigured || !supabase) {
      return res.status(500).json({
        error: 'Server authentication is not configured.'
      });
    }

    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(\S+)$/);

    if (!match) {
      return res.status(401).json({
        error: 'Missing or invalid Authorization header.'
      });
    }

    const token = match[1];
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data?.user) {
      return res.status(401).json({
        error: 'Invalid or expired access token.'
      });
    }

    // Derive user identity strictly from the verified Supabase token
    req.user = data.user;
    req.accessToken = token;
    req.supabase = createUserSupabaseClient(token);

    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { requireAuth };
