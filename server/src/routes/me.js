import { Router } from 'express';
import { pool } from '../db.js';
import { AppError, wrap } from '../lib/errors.js';
import { requireUser } from '../middleware/auth.js';
import { COVER_SQL, propertyRow } from '../lib/serialize.js';

const r = Router();
r.use(requireUser); // every route below is scoped to req.user.id — never to an id from the client

r.get('/saved', wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT p.*, ${COVER_SQL}, s.created_at AS saved_at FROM saved_properties s JOIN properties p ON p.id = s.property_id
     WHERE s.user_id = ? AND p.status = 'published' ORDER BY s.created_at DESC`, [req.user.id]);
  res.json({ items: rows.map((p) => propertyRow(p, { description: undefined })), ids: rows.map((p) => p.id) });
}));

r.put('/saved/:propertyId', wrap(async (req, res) => {
  const id = Number(req.params.propertyId);
  const [p] = await pool.query("SELECT id FROM properties WHERE id = ? AND status = 'published'", [id]);
  if (!p[0]) throw new AppError(404, 'Property not found.', 'not_found');
  await pool.query('INSERT IGNORE INTO saved_properties (user_id, property_id) VALUES (?,?)', [req.user.id, id]);
  res.json({ saved: true });
}));

r.delete('/saved/:propertyId', wrap(async (req, res) => {
  await pool.query('DELETE FROM saved_properties WHERE user_id = ? AND property_id = ?', [req.user.id, Number(req.params.propertyId)]);
  res.json({ saved: false });
}));

r.get('/enquiries', wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT e.id, e.property_id AS propertyId, COALESCE(p.name, e.property_name) AS propertyName, p.slug AS propertySlug,
            e.contact_method AS contactMethod, e.message, e.status, e.created_at AS createdAt, e.updated_at AS updatedAt
     FROM enquiries e LEFT JOIN properties p ON p.id = e.property_id WHERE e.user_id = ? ORDER BY e.created_at DESC`, [req.user.id]);
  res.json({ items: rows });
}));

export default r;
