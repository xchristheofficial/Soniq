// Token auth: HS256-signed bearer tokens (no extra dependency needed).
// Passwords are hashed with bcryptjs in the auth routes.
const crypto = require('crypto');
const config = require('../config/env');
const { one } = require('../db/database');

const b64url = (input) =>
  Buffer.from(input).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function signToken(user) {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const payload = b64url(JSON.stringify({
    sub: user.id,
    username: user.username,
    iat: now,
    exp: now + config.tokenTtlSeconds,
  }));
  const sig = b64url(crypto.createHmac('sha256', config.sessionSecret).update(`${header}.${payload}`).digest());
  return `${header}.${payload}.${sig}`;
}

function verifyToken(token) {
  try {
    const [header, payload, sig] = String(token || '').split('.');
    if (!header || !payload || !sig) return null;
    const expected = b64url(
      crypto.createHmac('sha256', config.sessionSecret).update(`${header}.${payload}`).digest(),
    );
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64').toString('utf8'));
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

function loadUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  const payload = token ? verifyToken(token) : null;
  if (!payload) return null;
  return one(
    'SELECT id, username, email, display_name, bio, avatar_color, created_at FROM users WHERE id = ?',
    [payload.sub],
  );
}

function authRequired(req, res, next) {
  const user = loadUser(req);
  if (!user) return res.status(401).json({ error: 'Authentication required' });
  req.user = user;
  return next();
}

function authOptional(req, res, next) {
  const user = loadUser(req);
  if (user) req.user = user;
  return next();
}

module.exports = { signToken, verifyToken, authRequired, authOptional };
