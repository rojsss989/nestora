// Creates (or promotes) the FIRST administrator. There is no default admin and no default password.
//   Interactive:  npm run seed:admin
//   Scripted:     set ADMIN_EMAIL, ADMIN_PASSWORD (and optionally ADMIN_NAME) in the environment first.
import 'dotenv/config';
import readline from 'node:readline';
import bcrypt from 'bcryptjs';
import { pool } from '../src/db.js';

const COMMON = new Set(['password1234', 'admin1234567', 'qwerty123456', '123456789012', 'letmein12345', 'welcome12345']);

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (s) => { if (s.includes(question)) process.stdout.write(s); else if (s === '\r\n' || s === '\n') process.stdout.write('\n'); };
    }
    rl.question(question, (a) => { rl.close(); resolve(a.trim()); });
  });
}

function problems(pw) {
  const p = [];
  if (pw.length < 12) p.push('at least 12 characters');
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw)) p.push('both upper- and lower-case letters');
  if (!/\d/.test(pw)) p.push('a number');
  if (COMMON.has(pw.toLowerCase())) p.push('to not be a commonly used password');
  return p;
}

try {
  const email = (process.env.ADMIN_EMAIL || (await ask('Admin email: '))).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('That does not look like a valid email address.');
  const name = process.env.ADMIN_NAME || (await ask('Admin full name (Enter for "Nestora Admin"): ')) || 'Nestora Admin';
  let password = process.env.ADMIN_PASSWORD;
  if (!password) {
    password = await ask('Admin password (hidden): ', { hidden: true });
    const again = await ask('Repeat password (hidden): ', { hidden: true });
    if (password !== again) throw new Error('Passwords did not match.');
  }
  const bad = problems(password);
  if (bad.length) throw new Error(`Password needs: ${bad.join(', ')}.`);

  const hash = await bcrypt.hash(password, 12);
  const [rows] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
  if (rows[0]) {
    await pool.query("UPDATE users SET role='admin', is_active=1, password_hash=?, full_name=?, token_version=token_version+1 WHERE id=?", [hash, name, rows[0].id]);
    console.log(`✓ Existing account ${email} is now an administrator (password reset, old sessions revoked).`);
  } else {
    await pool.query("INSERT INTO users (email, password_hash, full_name, role) VALUES (?,?,?, 'admin')", [email, hash, name]);
    console.log(`✓ Administrator ${email} created.`);
  }
  console.log('  Sign in at  /admin/login  on the website.');
} catch (e) {
  console.error('✗', e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
