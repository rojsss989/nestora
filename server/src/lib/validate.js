import { z } from 'zod';

export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address.').max(255);
export const passwordSchema = z
  .string()
  .min(10, 'Use at least 10 characters.')
  .max(128, 'Password is too long.')
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), 'Include at least one letter and one number.');
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^[+()\-.\s\d]{7,20}$/, 'Enter a valid phone number.')
  .refine((v) => (v.match(/\d/g) || []).length >= 7, 'Enter a valid phone number.');
export const nameSchema = z.string().trim().min(2, 'Enter your full name.').max(120);

export const httpUrl = z
  .string()
  .trim()
  .max(600)
  .url('Enter a valid URL.')
  .refine((u) => /^https?:\/\//i.test(u), 'Only http(s) URLs are allowed.');

export const validate = (schema, source = 'body') => (req, _res, next) => {
  const r = schema.safeParse(req[source]);
  if (!r.success) return next(r.error);
  req[source] = r.data;
  next();
};
