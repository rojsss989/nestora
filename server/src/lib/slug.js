import { pool } from '../db.js';

export const slugify = (s) =>
  String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120) || 'item';

export async function uniqueSlug(table, base, excludeId = 0) {
  const root = slugify(base);
  let slug = root;
  for (let n = 2; n < 500; n++) {
    const [r] = await pool.query(`SELECT id FROM ${table} WHERE slug = ? AND id <> ? LIMIT 1`, [slug, excludeId]);
    if (!r.length) return slug;
    slug = `${root}-${n}`;
  }
  return `${root}-${Date.now()}`;
}
