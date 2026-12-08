import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { AppError, wrap } from '../lib/errors.js';
import { emailSchema, nameSchema, phoneSchema, validate } from '../lib/validate.js';
import { sha256 } from '../lib/auth.js';
import { optionalUser } from '../middleware/auth.js';

const r = Router();

export const enquirySchema = z.object({
  fullName: nameSchema,
  email: emailSchema,
  phone: phoneSchema,
  propertyId: z.coerce.number().int().positive().optional().nullable(),
  contactMethod: z.enum(['email', 'phone', 'whatsapp']),
  message: z.string().trim().min(10, 'Please write at least 10 characters.').max(2000, 'Please keep your message under 2000 characters.'),
  website: z.string().max(200).optional(), // honeypot: real people never see or fill this field
});

r.post('/', optionalUser, validate(enquirySchema), wrap(async (req, res) => {
  const b = req.body;

  // Honeypot tripped => pretend success, store nothing.
  if (b.website) return res.status(201).json({ ok: true, reference: 'ENQ-000000' });
  // Link-stuffing is the commonest spam shape.
  if ((b.message.match(/https?:\/\//gi) || []).length > 2)
    throw new AppError(422, 'Please remove links from your message.', 'spam', { message: 'Too many links.' });

  let property = null;
  if (b.propertyId) {
    const [p] = await pool.query("SELECT id, name FROM properties WHERE id = ? AND status = 'published'", [b.propertyId]);
    if (!p[0]) throw new AppError(404, 'That property is no longer available.', 'not_found');
    property = p[0];
  }

  const dedupe = sha256([b.email, property?.id || 0, b.message.toLowerCase().replace(/\s+/g, ' ')].join('|'));
  const [dup] = await pool.query('SELECT id FROM enquiries WHERE dedupe_hash = ? AND created_at > DATE_SUB(NOW(), INTERVAL 24 HOUR) LIMIT 1', [dedupe]);
  if (dup[0]) throw new AppError(409, 'We already have this enquiry — there is no need to send it twice. We will be in touch.', 'duplicate');

  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM enquiries WHERE email = ? AND created_at > DATE_SUB(NOW(), INTERVAL 24 HOUR)', [b.email]);
  if (n >= 5) throw new AppError(429, 'You have sent several enquiries today. Please wait for us to respond.', 'too_many');

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [ins] = await conn.query(
      `INSERT INTO enquiries (property_id, property_name, user_id, full_name, email, phone, contact_method, message, dedupe_hash)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [property?.id ?? null, property?.name ?? null, req.user?.id ?? null, b.fullName, b.email, b.phone, b.contactMethod, b.message, dedupe]
    );
    await conn.query("INSERT INTO enquiry_status_history (enquiry_id, from_status, to_status, note) VALUES (?, NULL, 'new', 'Enquiry received')", [ins.insertId]);
    await conn.commit();
    res.status(201).json({ ok: true, reference: `ENQ-${String(ins.insertId).padStart(6, '0')}` });
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}));

export default r;
