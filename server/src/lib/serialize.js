import { pool } from '../db.js';

const parseJson = (s) => { try { const v = JSON.parse(s); return Array.isArray(v) ? v : []; } catch { return []; } };

export function propertyRow(p, extra = {}) {
  return {
    id: p.id, slug: p.slug, name: p.name, city: p.city, locality: p.locality, country: p.country,
    type: p.type, price: p.price, currency: p.currency, bedrooms: p.bedrooms, bathrooms: p.bathrooms,
    areaSqft: p.area_sqft, summary: p.summary, description: p.description, highlights: parseJson(p.highlights),
    videoUrl: p.video_url, status: p.status, featured: Boolean(p.featured), isDemo: Boolean(p.is_demo),
    publishedAt: p.published_at, createdAt: p.created_at, updatedAt: p.updated_at,
    coverUrl: p.cover_url ?? null, ...extra,
  };
}

export async function loadDetail(p) {
  const [images] = await pool.query('SELECT id, url, source, alt, sort_order AS sortOrder, is_cover AS isCover FROM property_images WHERE property_id = ? ORDER BY is_cover DESC, sort_order, id', [p.id]);
  const [am] = await pool.query('SELECT label FROM property_amenities WHERE property_id = ? ORDER BY id', [p.id]);
  return propertyRow(p, { images: images.map((i) => ({ ...i, isCover: Boolean(i.isCover) })), amenities: am.map((a) => a.label), coverUrl: images[0]?.url ?? null });
}

export const COVER_SQL = '(SELECT url FROM property_images i WHERE i.property_id = p.id ORDER BY i.is_cover DESC, i.sort_order, i.id LIMIT 1) AS cover_url';
