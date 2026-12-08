const { getSupabaseClient } = require('../config/supabase');

async function authenticateUser(req, res, next) {
  const authorization = req.get('authorization') || '';
  const match = authorization.match(/^Bearer\s+(\S+)$/i);

  if (!match) {
    return res.status(401).json({ message: 'A valid sign-in session is required.' });
  }

  try {
    const { data, error } = await getSupabaseClient().auth.getUser(match[1]);

    if (error) {
      if ([400, 401, 403].includes(error.status)) {
        return res.status(401).json({ message: 'A valid sign-in session is required.' });
      }
      return next(error);
    }

    if (!data.user) {
      return res.status(401).json({ message: 'A valid sign-in session is required.' });
    }

    req.authUser = {
      id: data.user.id,
      email: data.user.email,
      emailConfirmedAt: data.user.email_confirmed_at,
      appMetadata: data.user.app_metadata || {},
    };
    req.supabase = getSupabaseClient(match[1]);
    return next();
  } catch (error) {
    return next(error);
  }
}

async function authenticateOptionalUser(req, res, next) {
  if (req.get('authorization')) {
    return authenticateUser(req, res, next);
  }

  try {
    req.authUser = null;
    req.supabase = getSupabaseClient();
    return next();
  } catch (error) {
    return next(error);
  }
}

function requireVerifiedEmail(req, res, next) {
  if (!req.authUser?.emailConfirmedAt) {
    return res.status(403).json({ message: 'Verify your email address before placing an order.' });
  }

  return next();
}

function requireStoreAdmin(req, res, next) {
  if (!req.authUser) {
    return res.status(401).json({ message: 'A valid sign-in session is required.' });
  }

  if (req.authUser?.appMetadata?.store_role !== 'admin') {
    return res.status(403).json({ message: 'Store administrator access is required.' });
  }

  return next();
}

module.exports = {
  authenticateOptionalUser,
  authenticateUser,
  requireVerifiedEmail,
  requireStoreAdmin,
};
