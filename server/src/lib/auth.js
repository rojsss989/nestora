import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { config } from '../config.js';

// Two completely separate sessions: visitors/members use USER_COOKIE, the dashboard uses ADMIN_COOKIE.
export const USER_COOKIE = 'nestora_session';
export const ADMIN_COOKIE = 'nestora_admin';

export const hashPassword = (pw) => bcrypt.hash(pw, 12);
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser-not-a-real-password', 12);
export async function verifyPassword(pw, hash) {
  // Always run a bcrypt compare so "no such user" and "wrong password" take the same time.
  const ok = await bcrypt.compare(pw, hash || DUMMY_HASH);
  return Boolean(hash) && ok;
}

export const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const randomToken = () => crypto.randomBytes(32).toString('hex');

export function sessionTtlMs(aud) {
  return aud === 'admin' ? config.adminSessionHours * 3600e3 : config.userSessionDays * 86400e3;
}
export function setSession(res, user, aud) {
  const name = aud === 'admin' ? ADMIN_COOKIE : USER_COOKIE;
  const ttl = sessionTtlMs(aud);
  const token = jwt.sign({ tv: user.token_version }, config.jwtSecret, {
    subject: String(user.id),
    audience: aud,
    expiresIn: Math.floor(ttl / 1000),
  });
  res.cookie(name, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    maxAge: ttl,
    path: '/',
  });
}
export function clearSession(res, aud) {
  res.clearCookie(aud === 'admin' ? ADMIN_COOKIE : USER_COOKIE, { path: '/', httpOnly: true, sameSite: 'lax', secure: config.isProd });
}
export function verifyToken(token, aud) {
  try {
    return jwt.verify(token, config.jwtSecret, { audience: aud });
  } catch {
    return null;
  }
}

export const publicUser = (u) => ({
  id: u.id,
  email: u.email,
  fullName: u.full_name,
  phone: u.phone,
  role: u.role,
  createdAt: u.created_at,
});
