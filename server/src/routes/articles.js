import { Router } from 'express';
import { pool } from '../db.js';
import { AppError, wrap } from '../lib/errors.js';

const r = Router();
const shape = (a) => ({ id: a.id, slug: a.slug, title: a.title, category: a.category, excerpt: a.excerpt, coverUrl: a.cover_url, publishedAt: a.published_at, ...(a.body !== undefined && { body: a.body }) });

r.get('/', wrap(async (req, res) => {
  const cat = req.query.category;
  const [rows] = await pool.query(
    `SELECT id, slug, title, category, excerpt, cover_url, published_at FROM articles WHERE status='published' ${cat ? 'AND category = ?' : ''} ORDER BY published_at DESC, id DESC LIMIT 60`,
    cat ? [String(cat)] : []);
  res.json({ items: rows.map(shape) });
}));

r.get('/:slug', wrap(async (req, res) => {
  const [rows] = await pool.query("SELECT * FROM articles WHERE slug = ? AND status = 'published' LIMIT 1", [req.params.slug]);
  if (!rows[0]) throw new AppError(404, 'Article not found.', 'not_found');
  res.json({ article: shape(rows[0]) });
}));

export default r;
