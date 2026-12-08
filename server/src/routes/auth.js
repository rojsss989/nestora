import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { config } from '../config.js';
import { AppError, wrap } from '../lib/errors.js';
import { emailSchema, passwordSchema, nameSchema, phoneSchema, validate } from '../lib/validate.js';
import { hashPassword, verifyPassword, setSession, clearSession, publicUser, sha256, randomToken } from '../lib/auth.js';
import { requireUser } from '../middleware/auth.js';
import { sendMail } from '../lib/mailer.js';

const r = Router();

r.post('/register', validate(z.object({ fullName: nameSchema, email: emailSchema, password: passwordSchema, phone: phoneSchema.optional().or(z.literal('')) })),
  wrap(async (req, res) => {
    const { fullName, email, password, phone } = req.body;
    const [dup] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (dup.length) throw new AppError(409, 'An account with this email already exists. Try signing in.', 'email_taken', { email: 'Already registered.' });
    const hash = await hashPassword(password);
    const [ins] = await pool.query('INSERT INTO users (email, password_hash, full_name, phone) VALUES (?,?,?,?)', [email, hash, fullName, phone || null]);
    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [ins.insertId]);
    setSession(res, rows[0], 'user');
    res.status(201).json({ user: publicUser(rows[0]) });
  })
);

r.post('/login', validate(z.object({ email: emailSchema, password: z.string().min(1).max(128) })),
  wrap(async (req, res) => {
    const { email, password } = req.body;
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);
    const u = rows[0];
    const ok = await verifyPassword(password, u?.password_hash);
    if (!u || !ok || !u.is_active) throw new AppError(401, 'Incorrect email or password.', 'bad_credentials');
    setSession(res, u, 'user');
    res.json({ user: publicUser(u) });
  })
);

r.post('/logout', (_req, res) => {
  clearSession(res, 'user');
  res.json({ ok: true });
});

r.get('/me', requireUser, (req, res) => res.json({ user: publicUser(req.user) }));

r.patch('/me', requireUser, validate(z.object({ fullName: nameSchema, phone: phoneSchema.nullable().optional().or(z.literal('')) })),
  wrap(async (req, res) => {
    await pool.query('UPDATE users SET full_name = ?, phone = ? WHERE id = ?', [req.body.fullName, req.body.phone || null, req.user.id]);
    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    res.json({ user: publicUser(rows[0]) });
  })
);

r.post('/me/password', requireUser, validate(z.object({ currentPassword: z.string().min(1).max(128), newPassword: passwordSchema })),
  wrap(async (req, res) => {
    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!(await verifyPassword(req.body.currentPassword, rows[0].password_hash)))
      throw new AppError(400, 'Your current password is incorrect.', 'bad_credentials', { currentPassword: 'Incorrect password.' });
    // Bump token_version => every other session for this account is signed out.
    await pool.query('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?', [await hashPassword(req.body.newPassword), req.user.id]);
    const [fresh] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    setSession(res, fresh[0], 'user');
    res.json({ ok: true });
  })
);

// Always responds identically, whether or not the email exists (no account enumeration).
r.post('/forgot-password', validate(z.object({ email: emailSchema })),
  wrap(async (req, res) => {
    const [rows] = await pool.query('SELECT id, email, full_name FROM users WHERE email = ? AND is_active = 1', [req.body.email]);
    if (rows[0]) {
      const token = randomToken();
      await pool.query('UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL', [rows[0].id]);
      await pool.query('INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?,?, DATE_ADD(NOW(), INTERVAL 1 HOUR))', [rows[0].id, sha256(token)]);
      const link = `${config.clientOrigin}/reset-password?token=${token}`;
      sendMail({ to: rows[0].email, subject: 'Reset your Nestora password', text: `Hello ${rows[0].full_name},\n\nUse this link within one hour to choose a new password:\n${link}\n\nIf you did not ask for this, you can ignore this email.` }).catch((e) => console.error('[mail] failed:', e.message));
    }
    res.json({ ok: true, message: 'If an account exists for that email, a reset link is on its way.' });
  })
);

r.post('/reset-password', validate(z.object({ token: z.string().length(64), password: passwordSchema })),
  wrap(async (req, res) => {
    const [rows] = await pool.query('SELECT id, user_id FROM password_reset_tokens WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW() LIMIT 1', [sha256(req.body.token)]);
    if (!rows[0]) throw new AppError(400, 'This reset link is invalid or has expired. Please request a new one.', 'bad_token');
    await pool.query('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?', [await hashPassword(req.body.password), rows[0].user_id]);
    await pool.query('UPDATE password_reset_tokens SET used_at = NOW() WHERE id = ?', [rows[0].id]);
    res.json({ ok: true });
  })
);

export default r;
