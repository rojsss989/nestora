// End-to-end API test against a RUNNING server + real database.
//   1. npm run db:migrate && npm run seed:demo
//   2. Start the API (npm start) in another terminal
//   3. TEST_ADMIN_EMAIL=you@x.com TEST_ADMIN_PASSWORD=... npm run test:api
// It creates a few clearly-named test records and deletes them at the end.
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { pool } from '../src/db.js';

const BASE = process.env.TEST_BASE || `http://localhost:${process.env.PORT || 4000}`;
const ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const ADMIN_EMAIL = process.env.TEST_ADMIN_EMAIL, ADMIN_PASSWORD = process.env.TEST_ADMIN_PASSWORD;
const here = path.dirname(fileURLToPath(import.meta.url));
const SAMPLE_JPG = path.resolve(here, '../../client/public/demo/living-1.jpg');

class Client {
  jar = {};
  async req(method, url, body, { raw, headers = {} } = {}) {
    const h = { Origin: ORIGIN, Cookie: Object.entries(this.jar).map(([k, v]) => `${k}=${v}`).join('; '), ...headers };
    let payload = body;
    if (body && !(body instanceof FormData)) { h['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
    const res = await fetch(BASE + url, { method, headers: h, body: payload });
    for (const c of res.headers.getSetCookie?.() || []) { const [kv] = c.split(';'); const i = kv.indexOf('='); const v = kv.slice(i + 1); if (v) this.jar[kv.slice(0, i)] = v; else delete this.jar[kv.slice(0, i)]; }
    const text = await res.text(); let json; try { json = JSON.parse(text); } catch { json = text; }
    return { status: res.status, body: json, headers: res.headers, raw: raw ? text : undefined };
  }
  get = (u, o) => this.req('GET', u, undefined, o); post = (u, b, o) => this.req('POST', u, b, o);
  put = (u, b) => this.req('PUT', u, b); patch = (u, b) => this.req('PATCH', u, b); del = (u) => this.req('DELETE', u);
}

let pass = 0, fail = 0; const failures = [];
const t = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ✓ ${name}`); } else { fail++; failures.push(name); console.log(`  ✗ ${name} ${extra}`); } };
const section = (s) => console.log(`\n${s}`);
const tag = crypto.randomBytes(4).toString('hex');
const email1 = `test-a-${tag}@example.test`, email2 = `test-b-${tag}@example.test`;
const PW = 'Sample-Passw0rd-1';

const anon = new Client(), userA = new Client(), userB = new Client(), admin = new Client();
let createdPropertyId = null;

try {
  section('Health & public catalogue');
  t('health endpoint reports DB ok', (await anon.get('/api/health')).body.ok === true);
  let r = await anon.get('/api/properties?limit=3');
  t('lists published properties with pagination info', r.status === 200 && r.body.items.length === 3 && r.body.total >= 6 && r.body.pages >= 2, JSON.stringify(r.body).slice(0, 120));
  t('list items carry a cover image', r.body.items.every((p) => p.coverUrl));
  t('list does not leak unpublished data fields like status=draft', r.body.items.every((p) => p.status === 'published'));
  const total = (await anon.get('/api/properties?limit=24')).body.total;
  r = await anon.get('/api/properties?city=Mumbai'); t('filter by city', r.body.items.length >= 1 && r.body.items.every((p) => p.city === 'Mumbai'));
  r = await anon.get('/api/properties?type=villa'); t('filter by type', r.body.items.length >= 1 && r.body.items.every((p) => p.type === 'villa'));
  r = await anon.get('/api/properties?minBeds=4'); t('filter by min bedrooms', r.body.items.length >= 1 && r.body.items.every((p) => p.bedrooms >= 4));
  r = await anon.get('/api/properties?minPrice=3000000&maxPrice=5000000'); t('filter by price range', r.body.items.length >= 1 && r.body.items.every((p) => p.price >= 3e6 && p.price <= 5e6));
  r = await anon.get('/api/properties?minArea=3000'); t('filter by min area', r.body.items.length >= 1 && r.body.items.every((p) => p.areaSqft >= 3000));
  r = await anon.get('/api/properties?q=lisbon'); t('free-text search (city)', r.body.items.length === 1 && r.body.items[0].city === 'Lisbon');
  r = await anon.get('/api/properties?q=zzzznomatch'); t('empty result is a clean empty list', r.status === 200 && r.body.items.length === 0 && r.body.total === 0);
  r = await anon.get('/api/properties?sort=price_asc&limit=24'); const ps = r.body.items.map((p) => p.price); t('sort price ascending', ps.every((v, i) => !i || ps[i - 1] <= v));
  r = await anon.get('/api/properties?sort=price_desc&limit=24'); const pd = r.body.items.map((p) => p.price); t('sort price descending', pd.every((v, i) => !i || pd[i - 1] >= v));
  r = await anon.get('/api/properties?page=2&limit=4'); t('pagination page 2', r.body.page === 2 && r.body.items.length === Math.min(4, total - 4));
  r = await anon.get('/api/properties?minBeds=abc'); t('invalid filter value is rejected (422)', r.status === 422);
  r = await anon.get("/api/properties?q=%27%20OR%201%3D1%20--"); t('SQL-injection style search returns normally, no error', r.status === 200 && r.body.total === 0);
  r = await anon.get('/api/properties/filters'); t('filter metadata derived from data', r.body.cities.length >= 4 && r.body.maxPrice > r.body.minPrice);
  const first = (await anon.get('/api/properties?limit=1')).body.items[0];
  r = await anon.get(`/api/properties/${first.slug}`); t('detail has images, amenities, description', r.body.property.images.length >= 3 && r.body.property.amenities.length >= 1 && !!r.body.property.description);
  t('unknown slug is 404', (await anon.get('/api/properties/does-not-exist')).status === 404);
  r = await anon.get('/api/articles'); t('articles list', r.body.items.length >= 6);
  t('article detail has body', (await anon.get(`/api/articles/${r.body.items[0].slug}`)).body.article.body.length > 100);

  section('Accounts');
  t('weak password rejected at registration', (await userA.post('/api/auth/register', { fullName: 'Test A', email: email1, password: 'short' })).status === 422);
  r = await userA.post('/api/auth/register', { fullName: 'Test A', email: email1, password: PW, phone: '+91 98765 43210' });
  t('registration succeeds and signs in', r.status === 201 && r.body.user.email === email1);
  t('response never contains a password hash', !JSON.stringify(r.body).includes('hash') && !JSON.stringify(r.body).includes('$2'));
  { const raw = await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN }, body: JSON.stringify({ email: email1, password: PW }) });
    const sc = (raw.headers.getSetCookie?.() || []).join(' | ');
    t('session cookie is HttpOnly + SameSite=Lax', /nestora_session=/.test(sc) && /HttpOnly/i.test(sc) && /SameSite=Lax/i.test(sc), sc); }
  t('duplicate email rejected (409)', (await anon.post('/api/auth/register', { fullName: 'X Y', email: email1, password: PW })).status === 409);
  t('/me returns the user', (await userA.get('/api/auth/me')).body.user.email === email1);
  t('/me without a session is 401', (await anon.get('/api/auth/me')).status === 401);
  t('wrong password is 401', (await anon.post('/api/auth/login', { email: email1, password: 'Wrong-Passw0rd-9' })).status === 401);
  r = await userA.patch('/api/auth/me', { fullName: 'Test A Renamed', phone: '+44 20 7946 0000' }); t('profile update persists', r.body.user.fullName === 'Test A Renamed');
  r = await userB.post('/api/auth/register', { fullName: 'Test B', email: email2, password: PW }); t('second user registers', r.status === 201);

  section('Saved properties');
  t('saving requires login', (await anon.put(`/api/me/saved/${first.id}`)).status === 401);
  t('save a property', (await userA.put(`/api/me/saved/${first.id}`)).body.saved === true);
  t('saving twice is harmless', (await userA.put(`/api/me/saved/${first.id}`)).status === 200);
  r = await userA.get('/api/me/saved'); t('saved list contains it', r.body.ids.includes(first.id) && r.body.items.length === 1);
  t("another user's saved list is separate", (await userB.get('/api/me/saved')).body.items.length === 0);
  t('unsave works', (await userA.del(`/api/me/saved/${first.id}`)).body.saved === false && (await userA.get('/api/me/saved')).body.items.length === 0);

  section('Enquiries (persisted in MySQL)');
  const enq = { fullName: 'Test Buyer', email: `buyer-${tag}@example.test`, phone: '+971 50 123 4567', propertyId: first.id, contactMethod: 'whatsapp', message: `Interested in a viewing please. ref ${tag}` };
  t('invalid email rejected', (await anon.post('/api/enquiries', { ...enq, email: 'nope' })).status === 422);
  t('missing phone rejected', (await anon.post('/api/enquiries', { ...enq, phone: '' })).status === 422);
  t('too-short message rejected', (await anon.post('/api/enquiries', { ...enq, message: 'hi' })).status === 422);
  t('unknown property rejected', (await anon.post('/api/enquiries', { ...enq, propertyId: 99999999 })).status === 404);
  t('link-stuffed spam rejected', (await anon.post('/api/enquiries', { ...enq, message: 'buy http://a.test http://b.test http://c.test now' })).status === 422);
  r = await userA.post('/api/enquiries', enq);
  t('valid enquiry accepted with reference', r.status === 201 && /^ENQ-\d{6}$/.test(r.body.reference));
  const [[row]] = await pool.query('SELECT * FROM enquiries WHERE email = ?', [enq.email]);
  t('row really exists in the database', !!row && row.property_id === first.id && row.status === 'new' && row.property_name === first.name);
  t('enquiry linked to the signed-in account', row && row.user_id !== null);
  t('exact duplicate blocked (409)', (await userA.post('/api/enquiries', enq)).status === 409);
  r = await anon.post('/api/enquiries', { ...enq, email: `bot-${tag}@example.test`, website: 'http://spam.test' });
  t('honeypot: pretends success', r.status === 201);
  const [[bot]] = await pool.query('SELECT COUNT(*) n FROM enquiries WHERE email = ?', [`bot-${tag}@example.test`]); t('honeypot: stores nothing', bot.n === 0);
  r = await anon.post('/api/enquiries', { fullName: 'General Person', email: `gen-${tag}@example.test`, phone: '+91 22 1234 5678', contactMethod: 'email', message: 'A general question about your services.' });
  t('general (no property) enquiry works', r.status === 201);
  r = await userA.get('/api/me/enquiries'); t('user sees their own enquiry history', r.body.items.length === 1 && r.body.items[0].status === 'new');
  t("other user sees none of A's enquiries", (await userB.get('/api/me/enquiries')).body.items.length === 0);
  t('anonymous cannot read enquiry history', (await anon.get('/api/me/enquiries')).status === 401);

  section('Admin protection (server-enforced)');
  for (const [m, u] of [['GET', '/api/admin/enquiries'], ['GET', '/api/admin/stats'], ['GET', '/api/admin/properties'], ['POST', '/api/admin/properties'], ['DELETE', '/api/admin/properties/1'], ['PATCH', '/api/admin/enquiries/1/status'], ['POST', '/api/admin/uploads'], ['GET', '/api/admin/articles']])
    t(`anonymous ${m} ${u} → 401`, (await anon.req(m, u, m === 'GET' ? undefined : {})).status === 401);
  t('regular user session cannot reach admin API → 401', (await userA.get('/api/admin/enquiries')).status === 401);
  t('regular user cannot use admin login → 401', (await new Client().post('/api/admin/auth/login', { email: email1, password: PW })).status === 401);
  const forged = new Client(); forged.jar.nestora_admin = userA.jar.nestora_session;
  t("a normal user's token placed in the admin cookie is refused", (await forged.get('/api/admin/stats')).status === 401);
  r = await anon.req('POST', '/api/enquiries', enq, { headers: { Origin: 'http://evil.example' } }); t('foreign Origin header rejected (403)', r.status === 403);

  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.log('\n  (skipping admin-session tests: set TEST_ADMIN_EMAIL and TEST_ADMIN_PASSWORD)');
  } else {
    section('Admin dashboard');
    r = await admin.post('/api/admin/auth/login', { email: ADMIN_EMAIL, password: ADMIN_PASSWORD }); t('admin signs in', r.status === 200 && r.body.admin.role === 'admin');
    t('admin cookie is separate from member cookie', !!admin.jar.nestora_admin && !admin.jar.nestora_session);
    r = await admin.get('/api/admin/stats'); t('stats computed from real rows', r.body.properties.total >= 6 && r.body.enquiries.total >= 2 && r.body.enquiries.new >= 2);
    r = await admin.get(`/api/admin/enquiries?q=${tag}`); t('admin can search enquiries', r.body.total >= 1);
    const enqId = r.body.items.find((x) => x.email === enq.email).id;
    r = await admin.get(`/api/admin/enquiries/${enqId}`); t('admin sees full contact details', r.body.enquiry.phone === enq.phone && r.body.enquiry.email === enq.email && r.body.history.length === 1);
    r = await admin.get('/api/admin/enquiries?status=new'); t('filter enquiries by status', r.body.items.every((x) => x.status === 'new'));
    t('invalid status rejected', (await admin.patch(`/api/admin/enquiries/${enqId}/status`, { status: 'bogus' })).status === 422);
    t('status → contacted', (await admin.patch(`/api/admin/enquiries/${enqId}/status`, { status: 'contacted', note: 'Called, left voicemail' })).status === 200);
    t('status → in_progress', (await admin.patch(`/api/admin/enquiries/${enqId}/status`, { status: 'in_progress' })).status === 200);
    r = await admin.get(`/api/admin/enquiries/${enqId}`); t('status history recorded in order', r.body.enquiry.status === 'in_progress' && r.body.history.map((h) => h.toStatus).join() === 'new,contacted,in_progress');
    t('member sees the updated status', (await userA.get('/api/me/enquiries')).body.items[0].status === 'in_progress');
    t('status → closed', (await admin.patch(`/api/admin/enquiries/${enqId}/status`, { status: 'closed' })).status === 200);

    section('Admin property management & uploads');
    const body = { name: `ZZ Test Property ${tag}`, city: 'Testville', locality: 'Central', country: 'Testland', type: 'villa', price: 123456, currency: 'usd', bedrooms: 3, bathrooms: 2, areaSqft: 1800, summary: 'Test', description: 'Test description', highlights: ['One', 'Two'], amenities: ['Pool', 'Gym', 'Pool'], featured: true };
    t('negative price rejected', (await admin.post('/api/admin/properties', { ...body, price: -5 })).status === 422);
    r = await admin.post('/api/admin/properties', body); t('create property as draft', r.status === 201 && r.body.property.status === 'draft' && r.body.property.currency === 'USD');
    createdPropertyId = r.body.property.id; const slug = r.body.property.slug;
    t('duplicate amenities collapsed', r.body.property.amenities.length === 2);
    t('draft is invisible to the public', (await anon.get(`/api/properties/${slug}`)).status === 404);
    t('cannot publish with no images (422)', (await admin.patch(`/api/admin/properties/${createdPropertyId}/status`, { status: 'published' })).status === 422);
    const fd = new FormData(); fd.append('images', new Blob([fs.readFileSync(SAMPLE_JPG)], { type: 'image/jpeg' }), 'a.jpg'); fd.append('images', new Blob([fs.readFileSync(SAMPLE_JPG)], { type: 'image/jpeg' }), 'b.jpg');
    r = await admin.req('POST', `/api/admin/properties/${createdPropertyId}/images`, fd); t('multi-file upload via file picker endpoint', r.status === 201 && r.body.property.images.length === 2 && r.body.property.images.every((i) => i.source === 'upload'));
    const upUrl = r.body.property.images[0].url; t('first upload becomes cover', r.body.property.images[0].isCover === true);
    const img = await fetch(BASE + upUrl); t('uploaded file is served back', img.status === 200 && img.headers.get('content-type') === 'image/jpeg' && img.headers.get('x-content-type-options') === 'nosniff');
    const fake = new FormData(); fake.append('images', new Blob(['<script>alert(1)</script> not an image at all'], { type: 'image/jpeg' }), 'evil.jpg');
    r = await admin.req('POST', `/api/admin/properties/${createdPropertyId}/images`, fake); t('fake image (wrong magic bytes) rejected', r.status === 400);
    const svg = new FormData(); svg.append('images', new Blob(['<svg xmlns="http://www.w3.org/2000/svg"/>'], { type: 'image/svg+xml' }), 'x.svg');
    t('SVG upload rejected', (await admin.req('POST', `/api/admin/properties/${createdPropertyId}/images`, svg)).status === 400);
    t('anonymous cannot upload', (await anon.req('POST', `/api/admin/properties/${createdPropertyId}/images`, fd)).status === 401);
    r = await admin.post(`/api/admin/properties/${createdPropertyId}/images/url`, { url: 'https://example.com/photo.jpg', alt: 'External' }); t('add image by URL', r.status === 201 && r.body.property.images.length === 3);
    t('javascript: URL rejected', (await admin.post(`/api/admin/properties/${createdPropertyId}/images/url`, { url: 'javascript:alert(1)' })).status === 422);
    const urlImg = r.body.property.images.find((i) => i.source === 'url');
    r = await admin.patch(`/api/admin/properties/${createdPropertyId}/images/${urlImg.id}`, { isCover: true }); t('change cover image', r.body.property.images[0].id === urlImg.id);
    t('publish now succeeds', (await admin.patch(`/api/admin/properties/${createdPropertyId}/status`, { status: 'published' })).status === 200);
    r = await anon.get(`/api/properties/${slug}`); t('published property is public with 3 images', r.status === 200 && r.body.property.images.length === 3);
    r = await anon.get('/api/properties?q=ZZ+Test'); t('and appears in search', r.body.total === 1);
    r = await admin.put(`/api/admin/properties/${createdPropertyId}`, { ...body, price: 999999, name: body.name + ' (edited)', status: 'published' }); t('edit property', r.status === 200 && r.body.property.price === 999999);
    t('unpublish', (await admin.patch(`/api/admin/properties/${createdPropertyId}/status`, { status: 'draft' })).status === 200 && (await anon.get(`/api/properties/${slug}`)).status === 404);
    r = await admin.get('/api/admin/properties?status=draft'); t('admin list shows drafts', r.body.items.some((p) => p.id === createdPropertyId));
    const diskName = path.basename(upUrl);
    const delImg = await admin.del(`/api/admin/properties/${createdPropertyId}/images/${r.body.items ? (await admin.get(`/api/admin/properties/${createdPropertyId}`)).body.property.images.find((i) => i.source === 'upload').id : 0}`);
    t('delete one image', delImg.status === 200 && delImg.body.property.images.length === 2);

    section('Admin content (articles)');
    r = await admin.post('/api/admin/articles', { title: `ZZ Test Article ${tag}`, category: 'investment', excerpt: 'x', body: 'A reasonably long body for the test article to pass validation.', status: 'published' }); t('create article', r.status === 201);
    const artId = r.body.id; t('published article is public', (await anon.get(`/api/articles/${r.body.slug}`)).status === 200);
    t('delete article', (await admin.del(`/api/admin/articles/${artId}`)).status === 200);

    t('admin logout clears the admin session', (await admin.post('/api/admin/auth/logout', {})).status === 200 && (await admin.get('/api/admin/stats')).status === 401);
  }

  section('Password change, forgot & reset');
  t('wrong current password rejected', (await userA.post('/api/auth/me/password', { currentPassword: 'Nope-Passw0rd-1', newPassword: 'Another-Passw0rd-2' })).status === 400);
  const oldSession = userA.jar.nestora_session; const stale = new Client(); stale.jar.nestora_session = oldSession;
  t('password change succeeds', (await userA.post('/api/auth/me/password', { currentPassword: PW, newPassword: 'Another-Passw0rd-2' })).status === 200);
  t('old sessions are revoked after a password change', (await stale.get('/api/auth/me')).status === 401);
  t('current session survives', (await userA.get('/api/auth/me')).status === 200);
  r = await anon.post('/api/auth/forgot-password', { email: email1 }); const r2 = await anon.post('/api/auth/forgot-password', { email: `nobody-${tag}@example.test` });
  t('forgot-password reply is identical for known and unknown emails', r.status === 200 && JSON.stringify(r.body) === JSON.stringify(r2.body));
  const [[tok]] = await pool.query('SELECT token_hash FROM password_reset_tokens WHERE user_id = (SELECT id FROM users WHERE email = ?) AND used_at IS NULL', [email1]);
  t('a reset token (hash only) was stored', !!tok && tok.token_hash.length === 64);
  // The raw token only exists in the email, so we plant a known one to exercise the reset endpoint itself:
  const raw = crypto.randomBytes(32).toString('hex');
  const [[u1]] = await pool.query('SELECT id FROM users WHERE email = ?', [email1]);
  await pool.query('INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?,?, DATE_ADD(NOW(), INTERVAL 1 HOUR))', [u1.id, crypto.createHash('sha256').update(raw).digest('hex')]);
  t('garbage token rejected', (await anon.post('/api/auth/reset-password', { token: 'a'.repeat(64), password: 'Brand-New-Passw0rd-3' })).status === 400);
  t('weak new password rejected', (await anon.post('/api/auth/reset-password', { token: raw, password: 'weak' })).status === 422);
  t('valid token resets the password', (await anon.post('/api/auth/reset-password', { token: raw, password: 'Brand-New-Passw0rd-3' })).status === 200);
  t('token cannot be reused', (await anon.post('/api/auth/reset-password', { token: raw, password: 'Yet-Another-Passw0rd-4' })).status === 400);
  const expired = crypto.randomBytes(32).toString('hex');
  await pool.query('INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?,?, DATE_SUB(NOW(), INTERVAL 1 MINUTE))', [u1.id, crypto.createHash('sha256').update(expired).digest('hex')]);
  t('expired token rejected', (await anon.post('/api/auth/reset-password', { token: expired, password: 'Yet-Another-Passw0rd-4' })).status === 400);
  t('can sign in with the new password', (await new Client().post('/api/auth/login', { email: email1, password: 'Brand-New-Passw0rd-3' })).status === 200);
  t('old password no longer works', (await new Client().post('/api/auth/login', { email: email1, password: PW })).status === 401);
  t('logout clears session', (await userB.post('/api/auth/logout', {})).status === 200 && (await userB.get('/api/auth/me')).status === 401);
} catch (e) {
  fail++; failures.push('UNEXPECTED: ' + e.message); console.error('\nUnexpected error:', e);
} finally {
  // Clean up everything this run created.
  await pool.query("DELETE FROM enquiries WHERE email LIKE ?", [`%-${tag}@example.test`]);
  await pool.query('DELETE FROM users WHERE email LIKE ?', [`test-%-${tag}@example.test`]);
  if (createdPropertyId) {
    const [imgs] = await pool.query("SELECT url FROM property_images WHERE property_id = ? AND source='upload'", [createdPropertyId]);
    for (const i of imgs) fs.promises.unlink(path.resolve(here, '../uploads/properties', path.basename(i.url))).catch(() => {});
    await pool.query('DELETE FROM properties WHERE id = ?', [createdPropertyId]);
  }
  await pool.end();
}
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) { console.log('Failures:\n - ' + failures.join('\n - ')); process.exit(1); }
