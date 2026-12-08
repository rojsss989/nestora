import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { AppError } from './errors.js';

const dir = path.join(config.uploadDir, 'properties');
fs.mkdirSync(dir, { recursive: true });

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

export const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, dir),
    // Random server-chosen names: the client's filename is never used.
    filename: (_req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + EXT[file.mimetype]),
  }),
  limits: { fileSize: config.maxUploadBytes, files: 12 },
  fileFilter: (_req, file, cb) =>
    EXT[file.mimetype] ? cb(null, true) : cb(new AppError(400, 'Only JPEG, PNG or WebP images are allowed.')),
});

// Don't trust the declared mimetype: check the real file signature.
function looksLikeImage(buf) {
  if (buf.length < 12) return false;
  const jpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const png = buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const webp = buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP';
  return jpeg || png || webp;
}

/** Returns saved files that are genuine images; deletes (and reports) any that are not. */
export async function verifyUploaded(files = []) {
  const good = [];
  for (const f of files) {
    const fh = await fs.promises.open(f.path, 'r');
    const buf = Buffer.alloc(12);
    await fh.read(buf, 0, 12, 0);
    await fh.close();
    if (looksLikeImage(buf)) good.push(f);
    else await fs.promises.unlink(f.path).catch(() => {});
  }
  return good;
}

export const publicUrlFor = (file) => `/uploads/properties/${file.filename}`;

export async function removeUploadedFile(url) {
  if (!url || !url.startsWith('/uploads/properties/')) return;
  const name = path.basename(url);
  await fs.promises.unlink(path.join(dir, name)).catch(() => {});
}
