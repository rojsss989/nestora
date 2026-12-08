import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { AppError, wrap } from '../lib/errors.js';
import { httpUrl, emailSchema, validate } from '../lib/validate.js';
import { setSession, clearSession, verifyPassword, publicUser } from '../lib/auth.js';
import { requireAdmin } from '../middleware/auth.js';
import { uniqueSlug } from '../lib/slug.js';
import { COVER_SQL, loadDetail, propertyRow } from '../lib/serialize.js';
import { upload, verifyUploaded, publicUrlFor, removeUploadedFile } from '../lib/upload.js';

const r = Router();

/* ---------- Admin session (separate cookie, separate login) ---------- */
export const adminLoginHandlers = [
  validate(z.object({ email: emailSchema, password: z.string().min(1).max(128) })),
  wrap(async (req, res) => {
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ? LIMIT 1', [req.body.email]);
    const u = rows[0];
    const ok = await verifyPassword(req.body.password, u?.password_hash);
    // Same message for "no such user", "wrong password", "not an admin", "disabled": reveals nothing.
    if (!u || !ok || !u.is_active || u.role !== 'admin') throw new AppError(401, 'Incorrect email or password.', 'bad_credentials');
    setSession(res, u, 'admin');
    res.json({ admin: publicUser(u) });
  }),
];
r.post('/auth/logout', (_req, res) => { clearSession(res, 'admin'); res.json({ ok: true }); });

// ===== EVERYTHING BELOW REQUIRES A VALID ADMIN SESSION, CHECKED ON THE SERVER =====
r.use(requireAdmin);
r.get('/auth/me', (req, res) => res.json({ admin: publicUser(req.admin) }));

/* ---------- Dashboard stats (all from real rows) ---------- */
r.get('/stats', wrap(async (_req, res) => {
  const [[p]] = await pool.query("SELECT COUNT(*) AS total, SUM(status='published') AS published, SUM(status='draft') AS draft, SUM(featured=1 AND status='published') AS featured, SUM(is_demo=1) AS demo FROM properties");
  const [byStatus] = await pool.query('SELECT status, COUNT(*) AS n FROM enquiries GROUP BY status');
  const [[e7]] = await pool.query('SELECT COUNT(*) AS n FROM enquiries WHERE created_at > DATE_SUB(NOW(), INTERVAL 7 DAY)');
  const [[u]] = await pool.query("SELECT COUNT(*) AS total, SUM(role='admin') AS admins FROM users");
  const [[s]] = await pool.query('SELECT COUNT(*) AS n FROM saved_properties');
  const [top] = await pool.query(`SELECT COALESCE(p.name, e.property_name) AS name, p.slug, COUNT(*) AS n FROM enquiries e LEFT JOIN properties p ON p.id = e.property_id WHERE e.property_id IS NOT NULL OR e.property_name IS NOT NULL GROUP BY e.property_id, COALESCE(p.name, e.property_name), p.slug ORDER BY n DESC LIMIT 5`);
  const [daily] = await pool.query("SELECT DATE(created_at) AS day, COUNT(*) AS n FROM enquiries WHERE created_at > DATE_SUB(CURDATE(), INTERVAL 13 DAY) GROUP BY DATE(created_at) ORDER BY day");
  const counts = { new: 0, contacted: 0, in_progress: 0, closed: 0 };
  byStatus.forEach((x) => { counts[x.status] = x.n; });
  res.json({
    properties: { total: p.total, published: Number(p.published || 0), draft: Number(p.draft || 0), featured: Number(p.featured || 0), demo: Number(p.demo || 0) },
    enquiries: { ...counts, total: Object.values(counts).reduce((a, b) => a + b, 0), last7Days: e7.n },
    users: { total: u.total, admins: Number(u.admins || 0) }, savedProperties: s.n, topProperties: top, daily,
  });
}));

/* ---------- Enquiries ---------- */
const STATUSES = ['new', 'contacted', 'in_progress', 'closed'];
r.get('/enquiries', wrap(async (req, res) => {
  const q = z.object({
    status: z.enum(STATUSES).optional(), q: z.string().trim().max(100).optional(),
    propertyId: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20),
  }).parse(req.query);
  const where = ['1=1']; const args = [];
  if (q.status) { where.push('e.status = ?'); args.push(q.status); }
  if (q.propertyId) { where.push('e.property_id = ?'); args.push(q.propertyId); }
  if (q.q) { const l = `%${q.q.replace(/[%_\\]/g, '\\$&')}%`; where.push('(e.full_name LIKE ? OR e.email LIKE ? OR e.phone LIKE ? OR e.property_name LIKE ? OR e.message LIKE ?)'); args.push(l, l, l, l, l); }
  const W = where.join(' AND ');
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM enquiries e WHERE ${W}`, args);
  const [rows] = await pool.query(
    `SELECT e.id, e.full_name AS fullName, e.email, e.phone, e.contact_method AS contactMethod, e.message, e.status,
            e.property_id AS propertyId, COALESCE(p.name, e.property_name) AS propertyName, e.user_id AS userId, e.created_at AS createdAt
     FROM enquiries e LEFT JOIN properties p ON p.id = e.property_id WHERE ${W} ORDER BY e.created_at DESC, e.id DESC LIMIT ? OFFSET ?`,
    [...args, q.limit, (q.page - 1) * q.limit]);
  res.json({ items: rows, total, page: q.page, pages: Math.max(1, Math.ceil(total / q.limit)) });
}));

r.get('/enquiries/:id', wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT e.id, e.full_name AS fullName, e.email, e.phone, e.contact_method AS contactMethod, e.message, e.status,
            e.property_id AS propertyId, COALESCE(p.name, e.property_name) AS propertyName, p.slug AS propertySlug,
            e.user_id AS userId, u.email AS accountEmail, e.created_at AS createdAt, e.updated_at AS updatedAt
     FROM enquiries e LEFT JOIN properties p ON p.id = e.property_id LEFT JOIN users u ON u.id = e.user_id WHERE e.id = ?`, [req.params.id]);
  if (!rows[0]) throw new AppError(404, 'Enquiry not found.', 'not_found');
  const [history] = await pool.query(
    `SELECT h.id, h.from_status AS fromStatus, h.to_status AS toStatus, h.note, h.created_at AS createdAt, u.full_name AS changedBy
     FROM enquiry_status_history h LEFT JOIN users u ON u.id = h.changed_by WHERE h.enquiry_id = ? ORDER BY h.created_at, h.id`, [req.params.id]);
  res.json({ enquiry: rows[0], history });
}));

r.patch('/enquiries/:id/status', validate(z.object({ status: z.enum(STATUSES), note: z.string().trim().max(1000).optional() })), wrap(async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [cur] = await conn.query('SELECT status FROM enquiries WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!cur[0]) throw new AppError(404, 'Enquiry not found.', 'not_found');
    if (cur[0].status !== req.body.status || req.body.note) {
      await conn.query('UPDATE enquiries SET status = ? WHERE id = ?', [req.body.status, req.params.id]);
      await conn.query('INSERT INTO enquiry_status_history (enquiry_id, from_status, to_status, note, changed_by) VALUES (?,?,?,?,?)', [req.params.id, cur[0].status, req.body.status, req.body.note || null, req.admin.id]);
    }
    await conn.commit();
    res.json({ ok: true, status: req.body.status });
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
}));

/* ---------- Properties ---------- */
const optText = (max) => z.string().trim().max(max).nullable().optional().transform((v) => v || null);
const propSchema = z.object({
  name: z.string().trim().min(2).max(160),
  city: z.string().trim().min(2).max(100),
  locality: optText(120), country: optText(100),
  type: z.enum(['apartment', 'villa', 'penthouse', 'townhouse', 'other']),
  price: z.coerce.number().positive('Enter a price above zero.').max(1e12),
  currency: z.string().trim().length(3).transform((s) => s.toUpperCase()).default('USD'),
  bedrooms: z.coerce.number().int().min(0).max(50), bathrooms: z.coerce.number().int().min(0).max(50),
  areaSqft: z.coerce.number().int().min(0).max(1000000),
  summary: optText(300), description: optText(10000),
  highlights: z.array(z.string().trim().min(1).max(200)).max(10).default([]),
  amenities: z.array(z.string().trim().min(1).max(100)).max(40).default([]),
  videoUrl: z.union([httpUrl, z.literal(''), z.null()]).optional().transform((v) => v || null),
  featured: z.coerce.boolean().default(false),
  status: z.enum(['draft', 'published']).default('draft'),
});

async function assertPublishable(id) {
  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM property_images WHERE property_id = ?', [id]);
  if (!n) throw new AppError(422, 'Add at least one image before publishing this property.', 'needs_image');
}

async function writeAmenities(conn, id, labels) {
  await conn.query('DELETE FROM property_amenities WHERE property_id = ?', [id]);
  for (const l of [...new Set(labels)]) await conn.query('INSERT INTO property_amenities (property_id, label) VALUES (?,?)', [id, l]);
}

r.get('/properties', wrap(async (req, res) => {
  const q = z.object({ status: z.enum(['draft', 'published']).optional(), q: z.string().trim().max(100).optional(), demo: z.enum(['1', '0']).optional() }).parse(req.query);
  const where = ['1=1']; const args = [];
  if (q.status) { where.push('p.status = ?'); args.push(q.status); }
  if (q.demo) { where.push('p.is_demo = ?'); args.push(Number(q.demo)); }
  if (q.q) { const l = `%${q.q.replace(/[%_\\]/g, '\\$&')}%`; where.push('(p.name LIKE ? OR p.city LIKE ? OR p.locality LIKE ?)'); args.push(l, l, l); }
  const [rows] = await pool.query(`SELECT p.*, ${COVER_SQL}, (SELECT COUNT(*) FROM enquiries e WHERE e.property_id = p.id) AS enquiry_count FROM properties p WHERE ${where.join(' AND ')} ORDER BY p.updated_at DESC, p.id DESC`, args);
  res.json({ items: rows.map((p) => propertyRow(p, { description: undefined, enquiryCount: p.enquiry_count })) });
}));

r.get('/properties/:id', wrap(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM properties WHERE id = ?', [req.params.id]);
  if (!rows[0]) throw new AppError(404, 'Property not found.', 'not_found');
  res.json({ property: await loadDetail(rows[0]) });
}));

r.post('/properties', validate(propSchema), wrap(async (req, res) => {
  const b = req.body;
  if (b.status === 'published') throw new AppError(422, 'Create the property as a draft, add images, then publish.', 'needs_image');
  const slug = await uniqueSlug('properties', `${b.name} ${b.city}`);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [ins] = await conn.query(
      `INSERT INTO properties (slug,name,city,locality,country,type,price,currency,bedrooms,bathrooms,area_sqft,summary,description,highlights,video_url,status,featured,is_demo)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)`,
      [slug, b.name, b.city, b.locality, b.country, b.type, b.price, b.currency, b.bedrooms, b.bathrooms, b.areaSqft, b.summary, b.description, JSON.stringify(b.highlights), b.videoUrl, 'draft', b.featured ? 1 : 0]);
    await writeAmenities(conn, ins.insertId, b.amenities);
    await conn.commit();
    const [rows] = await pool.query('SELECT * FROM properties WHERE id = ?', [ins.insertId]);
    res.status(201).json({ property: await loadDetail(rows[0]) });
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
}));

r.put('/properties/:id', validate(propSchema), wrap(async (req, res) => {
  const id = Number(req.params.id); const b = req.body;
  const [cur] = await pool.query('SELECT id, status, published_at FROM properties WHERE id = ?', [id]);
  if (!cur[0]) throw new AppError(404, 'Property not found.', 'not_found');
  if (b.status === 'published') await assertPublishable(id);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(
      `UPDATE properties SET name=?,city=?,locality=?,country=?,type=?,price=?,currency=?,bedrooms=?,bathrooms=?,area_sqft=?,summary=?,description=?,highlights=?,video_url=?,status=?,featured=?,
       published_at = CASE WHEN ?='published' AND published_at IS NULL THEN NOW() ELSE published_at END WHERE id=?`,
      [b.name, b.city, b.locality, b.country, b.type, b.price, b.currency, b.bedrooms, b.bathrooms, b.areaSqft, b.summary, b.description, JSON.stringify(b.highlights), b.videoUrl, b.status, b.featured ? 1 : 0, b.status, id]);
    await writeAmenities(conn, id, b.amenities);
    await conn.commit();
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
  const [rows] = await pool.query('SELECT * FROM properties WHERE id = ?', [id]);
  res.json({ property: await loadDetail(rows[0]) });
}));

r.patch('/properties/:id/status', validate(z.object({ status: z.enum(['draft', 'published']) })), wrap(async (req, res) => {
  const id = Number(req.params.id);
  const [cur] = await pool.query('SELECT id FROM properties WHERE id = ?', [id]);
  if (!cur[0]) throw new AppError(404, 'Property not found.', 'not_found');
  if (req.body.status === 'published') await assertPublishable(id);
  await pool.query("UPDATE properties SET status = ?, published_at = CASE WHEN ? = 'published' AND published_at IS NULL THEN NOW() ELSE published_at END WHERE id = ?", [req.body.status, req.body.status, id]);
  res.json({ ok: true, status: req.body.status });
}));

r.delete('/properties/:id', wrap(async (req, res) => {
  const id = Number(req.params.id);
  const [imgs] = await pool.query("SELECT url FROM property_images WHERE property_id = ? AND source = 'upload'", [id]);
  const [del] = await pool.query('DELETE FROM properties WHERE id = ?', [id]); // images/amenities/saved rows cascade; enquiries keep a name snapshot
  if (!del.affectedRows) throw new AppError(404, 'Property not found.', 'not_found');
  await Promise.all(imgs.map((i) => removeUploadedFile(i.url)));
  res.json({ ok: true });
}));

/* ---------- Property images: file uploads + URLs ---------- */
async function ownedProperty(id) {
  const [rows] = await pool.query('SELECT id, name FROM properties WHERE id = ?', [id]);
  if (!rows[0]) throw new AppError(404, 'Property not found.', 'not_found');
  return rows[0];
}
async function addImages(propertyId, items) {
  const [[m]] = await pool.query('SELECT COALESCE(MAX(sort_order), -1) AS mx, SUM(is_cover) AS covers FROM property_images WHERE property_id = ?', [propertyId]);
  let order = m.mx + 1; let needCover = !Number(m.covers || 0);
  for (const it of items) {
    await pool.query('INSERT INTO property_images (property_id, url, source, alt, sort_order, is_cover) VALUES (?,?,?,?,?,?)', [propertyId, it.url, it.source, it.alt || null, order++, needCover ? 1 : 0]);
    needCover = false;
  }
}

r.post('/properties/:id/images', wrap(async (req, res, next) => {
  const p = await ownedProperty(req.params.id);
  req.property = p; next();
}), upload.array('images', 12), wrap(async (req, res) => {
  const good = await verifyUploaded(req.files);
  if (!good.length) throw new AppError(400, 'No valid images were received. Use JPEG, PNG or WebP files.', 'no_images');
  await addImages(req.property.id, good.map((f) => ({ url: publicUrlFor(f), source: 'upload', alt: req.property.name })));
  res.status(201).json({ property: await loadDetail((await pool.query('SELECT * FROM properties WHERE id = ?', [req.property.id]))[0][0]), rejected: req.files.length - good.length });
}));

r.post('/properties/:id/images/url', validate(z.object({ url: httpUrl, alt: z.string().trim().max(255).optional() })), wrap(async (req, res) => {
  const p = await ownedProperty(req.params.id);
  await addImages(p.id, [{ url: req.body.url, source: 'url', alt: req.body.alt || p.name }]);
  res.status(201).json({ property: await loadDetail((await pool.query('SELECT * FROM properties WHERE id = ?', [p.id]))[0][0]) });
}));

r.patch('/properties/:id/images/:imageId', validate(z.object({ alt: z.string().trim().max(255).optional(), isCover: z.boolean().optional() })), wrap(async (req, res) => {
  const p = await ownedProperty(req.params.id);
  const [img] = await pool.query('SELECT id FROM property_images WHERE id = ? AND property_id = ?', [req.params.imageId, p.id]);
  if (!img[0]) throw new AppError(404, 'Image not found.', 'not_found');
  if (req.body.alt !== undefined) await pool.query('UPDATE property_images SET alt = ? WHERE id = ?', [req.body.alt, img[0].id]);
  if (req.body.isCover) {
    await pool.query('UPDATE property_images SET is_cover = (id = ?) WHERE property_id = ?', [img[0].id, p.id]);
  }
  res.json({ property: await loadDetail((await pool.query('SELECT * FROM properties WHERE id = ?', [p.id]))[0][0]) });
}));

r.put('/properties/:id/images-order', validate(z.object({ ids: z.array(z.coerce.number().int().positive()).min(1).max(100) })), wrap(async (req, res) => {
  const p = await ownedProperty(req.params.id);
  for (let i = 0; i < req.body.ids.length; i++) await pool.query('UPDATE property_images SET sort_order = ? WHERE id = ? AND property_id = ?', [i, req.body.ids[i], p.id]);
  res.json({ property: await loadDetail((await pool.query('SELECT * FROM properties WHERE id = ?', [p.id]))[0][0]) });
}));

r.delete('/properties/:id/images/:imageId', wrap(async (req, res) => {
  const p = await ownedProperty(req.params.id);
  const [img] = await pool.query('SELECT id, url, source, is_cover FROM property_images WHERE id = ? AND property_id = ?', [req.params.imageId, p.id]);
  if (!img[0]) throw new AppError(404, 'Image not found.', 'not_found');
  await pool.query('DELETE FROM property_images WHERE id = ?', [img[0].id]);
  if (img[0].source === 'upload') await removeUploadedFile(img[0].url);
  const [[left]] = await pool.query('SELECT COUNT(*) AS n, SUM(is_cover) AS covers FROM property_images WHERE property_id = ?', [p.id]);
  if (left.n && !Number(left.covers)) await pool.query('UPDATE property_images SET is_cover = 1 WHERE property_id = ? ORDER BY sort_order, id LIMIT 1', [p.id]);
  if (!left.n) await pool.query("UPDATE properties SET status = 'draft' WHERE id = ?", [p.id]); // never leave a published listing with no imagery
  res.json({ property: await loadDetail((await pool.query('SELECT * FROM properties WHERE id = ?', [p.id]))[0][0]) });
}));

/* ---------- Generic upload (e.g. article covers) ---------- */
r.post('/uploads', upload.array('images', 4), wrap(async (req, res) => {
  const good = await verifyUploaded(req.files);
  if (!good.length) throw new AppError(400, 'No valid images were received.', 'no_images');
  res.status(201).json({ urls: good.map(publicUrlFor) });
}));

/* ---------- Articles (website content) ---------- */
const CATS = ['architecture', 'interiors', 'luxury-living', 'neighbourhoods', 'buying-guide', 'investment'];
const articleSchema = z.object({
  title: z.string().trim().min(3).max(200), category: z.enum(CATS), excerpt: optText(400),
  body: z.string().trim().min(20).max(60000),
  coverUrl: z.union([z.string().trim().max(700).regex(/^(https?:\/\/|\/uploads\/)/, 'Use an http(s) URL or an uploaded image.'), z.literal(''), z.null()]).optional().transform((v) => v || null),
  status: z.enum(['draft', 'published']).default('draft'),
});
r.get('/articles', wrap(async (_req, res) => {
  const [rows] = await pool.query('SELECT id, slug, title, category, status, published_at AS publishedAt, updated_at AS updatedAt FROM articles ORDER BY updated_at DESC');
  res.json({ items: rows });
}));
r.get('/articles/:id', wrap(async (req, res) => {
  const [rows] = await pool.query('SELECT id, slug, title, category, excerpt, body, cover_url AS coverUrl, status FROM articles WHERE id = ?', [req.params.id]);
  if (!rows[0]) throw new AppError(404, 'Article not found.', 'not_found');
  res.json({ article: rows[0] });
}));
r.post('/articles', validate(articleSchema), wrap(async (req, res) => {
  const b = req.body; const slug = await uniqueSlug('articles', b.title);
  const [ins] = await pool.query("INSERT INTO articles (slug,title,category,excerpt,body,cover_url,status,published_at) VALUES (?,?,?,?,?,?,?, CASE WHEN ?='published' THEN NOW() END)", [slug, b.title, b.category, b.excerpt, b.body, b.coverUrl, b.status, b.status]);
  res.status(201).json({ id: ins.insertId, slug });
}));
r.put('/articles/:id', validate(articleSchema), wrap(async (req, res) => {
  const b = req.body;
  const [u] = await pool.query("UPDATE articles SET title=?,category=?,excerpt=?,body=?,cover_url=?,status=?, published_at = CASE WHEN ?='published' AND published_at IS NULL THEN NOW() ELSE published_at END WHERE id=?", [b.title, b.category, b.excerpt, b.body, b.coverUrl, b.status, b.status, req.params.id]);
  if (!u.affectedRows) throw new AppError(404, 'Article not found.', 'not_found');
  res.json({ ok: true });
}));
r.delete('/articles/:id', wrap(async (req, res) => {
  const [d] = await pool.query('DELETE FROM articles WHERE id = ?', [req.params.id]);
  if (!d.affectedRows) throw new AppError(404, 'Article not found.', 'not_found');
  res.json({ ok: true });
}));

export default r;
