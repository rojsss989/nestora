import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { ZodError } from 'zod';
import multer from 'multer';
import { config } from './config.js';
import { ping } from './db.js';
import { AppError } from './lib/errors.js';
import { originCheck } from './middleware/security.js';
import authRoutes from './routes/auth.js';
import propertyRoutes from './routes/properties.js';
import meRoutes from './routes/me.js';
import enquiryRoutes from './routes/enquiries.js';
import articleRoutes from './routes/articles.js';
import adminRoutes, { adminLoginHandlers } from './routes/admin.js';

const app = express();
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);
app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })); // uploaded images are shown by the React origin
app.use(cors({ origin: config.clientOrigin, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: '100kb' }));
app.use(originCheck);

const limiter = (windowMin, max, message) =>
  rateLimit({ windowMs: windowMin * 60e3, limit: max, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: message, code: 'rate_limited' } });

app.use('/api', limiter(15, 600, 'Too many requests. Please slow down.'));
const authLimit = limiter(15, 20, 'Too many attempts. Please try again in a few minutes.');
['/api/auth/login', '/api/auth/register', '/api/auth/forgot-password', '/api/auth/reset-password', '/api/admin/auth/login'].forEach((p) => app.use(p, authLimit));
app.use('/api/enquiries', (req, res, next) => (req.method === 'POST' ? limiter(60, 10, 'Too many enquiries from this connection. Please try again later.')(req, res, next) : next()));

app.use('/uploads', express.static(config.uploadDir, { index: false, dotfiles: 'ignore', maxAge: '7d', setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff') }));

app.get('/api/health', async (_req, res) => {
  try { await ping(); res.json({ ok: true }); } catch { res.status(503).json({ ok: false, error: 'database unavailable' }); }
});
app.use('/api/auth', authRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/me', meRoutes);
app.use('/api/enquiries', enquiryRoutes);
app.use('/api/articles', articleRoutes);
app.post('/api/admin/auth/login', ...adminLoginHandlers);
app.use('/api/admin', adminRoutes);

app.use('/api', (_req, _res, next) => next(new AppError(404, 'Not found.', 'not_found')));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err instanceof ZodError) {
    const fields = {};
    for (const i of err.issues) fields[i.path.join('.') || '_'] ??= i.message;
    return res.status(422).json({ error: Object.values(fields)[0] || 'Please check the form.', code: 'validation', fields });
  }
  if (err instanceof AppError) return res.status(err.status).json({ error: err.message, code: err.code, fields: err.fields });
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? `Each image must be under ${Math.round(config.maxUploadBytes / 1048576)} MB.` : 'Upload rejected.';
    return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: msg, code: 'upload' });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed request body.', code: 'bad_json' });
  console.error('[error]', err);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.', code: 'server' });
});

try {
  await ping();
} catch (e) {
  console.error(`\n[db] Cannot reach MySQL at ${config.db.host}:${config.db.port} (${e.code || e.message}).\n     Start MySQL, check server/.env, then run: npm run db:migrate\n`);
  process.exit(1);
}
app.listen(config.port, () => console.log(`Nestora API listening on http://localhost:${config.port}  (${config.isProd ? 'production' : 'development'})`));
