import { pool } from '../db.js';
import { ADMIN_COOKIE, USER_COOKIE, verifyToken } from '../lib/auth.js';
import { AppError, wrap } from '../lib/errors.js';

async function userFromCookie(req, cookie, aud) {
  const token = req.cookies?.[cookie];
  if (!token) return null;
  const p = verifyToken(token, aud);
  if (!p) return null;
  // Re-read from the database on EVERY request: role changes, deactivation and
  // password changes (token_version) take effect immediately.
  const [rows] = await pool.query(
    'SELECT id, email, full_name, phone, role, is_active, token_version, created_at FROM users WHERE id = ? LIMIT 1',
    [p.sub]
  );
  const u = rows[0];
  if (!u || !u.is_active || u.token_version !== p.tv) return null;
  return u;
}

export const optionalUser = wrap(async (req, _res, next) => {
  req.user = await userFromCookie(req, USER_COOKIE, 'user');
  next();
});

export const requireUser = wrap(async (req, _res, next) => {
  const u = await userFromCookie(req, USER_COOKIE, 'user');
  if (!u) throw new AppError(401, 'Please sign in to continue.', 'unauthenticated');
  req.user = u;
  next();
});

// Server-side admin gate: needs the separate admin cookie AND role = 'admin' in the database.
export const requireAdmin = wrap(async (req, _res, next) => {
  const u = await userFromCookie(req, ADMIN_COOKIE, 'admin');
  if (!u) throw new AppError(401, 'Admin sign-in required.', 'unauthenticated');
  if (u.role !== 'admin') throw new AppError(403, 'Administrator access required.', 'forbidden');
  req.admin = u;
  next();
});
