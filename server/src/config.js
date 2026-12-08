import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env;
const isProd = env.NODE_ENV === 'production';

const secret = env.JWT_SECRET || '';
if (secret.length < 32) {
  console.error(
    '\n[config] JWT_SECRET is missing or shorter than 32 characters.\n' +
      '         Generate one with:\n' +
      '         node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"\n' +
      '         and put it in server/.env\n'
  );
  process.exit(1);
}

export const config = {
  isProd,
  port: Number(env.PORT || 4000),
  clientOrigin: (env.CLIENT_ORIGIN || 'http://localhost:5173').replace(/\/$/, ''),
  db: {
    host: env.DB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER || 'root',
    password: env.DB_PASSWORD || '',
    database: env.DB_NAME || 'nestora',
  },
  jwtSecret: secret,
  userSessionDays: Number(env.USER_SESSION_DAYS || 7),
  adminSessionHours: Number(env.ADMIN_SESSION_HOURS || 8),
  uploadDir: path.resolve(root, env.UPLOAD_DIR || './uploads'),
  maxUploadBytes: Number(env.MAX_UPLOAD_MB || 8) * 1024 * 1024,
  smtp: env.SMTP_HOST
    ? { host: env.SMTP_HOST, port: Number(env.SMTP_PORT || 587), user: env.SMTP_USER, pass: env.SMTP_PASS }
    : null,
  mailFrom: env.MAIL_FROM || 'Nestora <no-reply@example.com>',
};
