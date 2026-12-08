import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { AppError, wrap } from '../lib/errors.js';
import { COVER_SQL, loadDetail, propertyRow } from '../lib/serialize.js';
import { validate } from '../lib/validate.js';

const r = Router();
const TYPES = ['apartment', 'villa', 'penthouse', 'townhouse', 'other'];
const SORTS = {
  featured: 'p.featured DESC, p.published_at DESC, p.id DESC',
  newest: 'p.published_at DESC, p.id DESC',
  price_asc: 'p.price ASC, p.id ASC',
  price_desc: 'p.price DESC, p.id DESC',
};
const num = z.coerce.number().finite().nonnegative();
const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  city: z.string().trim().max(100).optional(),
  type: z.enum(TYPES).optional(),
  minPrice: num.optional(), maxPrice: num.optional(),
  minBeds: z.coerce.number().int().min(0).max(20).optional(),
  minBaths: z.coerce.number().int().min(0).max(20).optional(),
  minArea: num.optional(), maxArea: num.optional(),
  featured: z.enum(['1', 'true']).optional(),
  sort: z.enum(Object.keys(SORTS)).default('featured'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(24).default(9),
});

r.get('/', validate(listQuery, 'query'), wrap(async (req, res) => {
  const f = req.query;
  const where = ["p.status = 'published'"]; const args = [];
  if (f.q) { where.push('(p.name LIKE ? OR p.city LIKE ? OR p.locality LIKE ?)'); const l = `%${f.q.replace(/[%_\\]/g, '\\$&')}%`; args.push(l, l, l); }
  if (f.city) { where.push('p.city = ?'); args.push(f.city); }
  if (f.type) { where.push('p.type = ?'); args.push(f.type); }
  if (f.minPrice != null) { where.push('p.price >= ?'); args.push(f.minPrice); }
  if (f.maxPrice != null) { where.push('p.price <= ?'); args.push(f.maxPrice); }
  if (f.minBeds != null) { where.push('p.bedrooms >= ?'); args.push(f.minBeds); }
  if (f.minBaths != null) { where.push('p.bathrooms >= ?'); args.push(f.minBaths); }
  if (f.minArea != null) { where.push('p.area_sqft >= ?'); args.push(f.minArea); }
  if (f.maxArea != null) { where.push('p.area_sqft <= ?'); args.push(f.maxArea); }
  if (f.featured) where.push('p.featured = 1');
  const W = where.join(' AND ');
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM properties p WHERE ${W}`, args);
  const [rows] = await pool.query(
    `SELECT p.*, ${COVER_SQL} FROM properties p WHERE ${W} ORDER BY ${SORTS[f.sort]} LIMIT ? OFFSET ?`,
    [...args, f.limit, (f.page - 1) * f.limit]
  );
  res.json({ items: rows.map((p) => propertyRow(p, { description: undefined })), total, page: f.page, pages: Math.max(1, Math.ceil(total / f.limit)) });
}));

// Values that power the filter controls, computed from real published data.
r.get('/filters', wrap(async (_req, res) => {
  const [cities] = await pool.query("SELECT city, COUNT(*) AS n FROM properties WHERE status='published' GROUP BY city ORDER BY city");
  const [types] = await pool.query("SELECT type, COUNT(*) AS n FROM properties WHERE status='published' GROUP BY type ORDER BY type");
  const [[m]] = await pool.query("SELECT MIN(price) AS minPrice, MAX(price) AS maxPrice, MAX(bedrooms) AS maxBeds, MIN(area_sqft) AS minArea, MAX(area_sqft) AS maxArea, COUNT(*) AS total FROM properties WHERE status='published'");
  res.json({ cities, types, ...m });
}));

r.get('/:slug', wrap(async (req, res) => {
  const [rows] = await pool.query("SELECT p.* FROM properties p WHERE p.slug = ? AND p.status = 'published' LIMIT 1", [req.params.slug]);
  if (!rows[0]) throw new AppError(404, 'Property not found.', 'not_found');
  res.json({ property: await loadDetail(rows[0]) });
}));

export default r;
