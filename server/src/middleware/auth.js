const API_KEY = process.env.API_KEY || 'orbit_dev_key_2026';

export function requireApiKey(req, res, next) {
  const key = req.headers['x-api-key'];
  if (!key || key !== API_KEY) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

export function simpleAuth(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (authHeader === `Bearer ${API_KEY}`) {
    req.isAdmin = true;
  } else {
    req.isAdmin = false;
  }
  next();
}
