import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function check(v) {
  const e = {};
  if (v.fullName.trim().length < 2) e.fullName = 'Please enter your full name.';
  if (!EMAIL.test(v.email.trim())) e.email = 'Enter a valid email address.';
  const digits = (v.phone.match(/\d/g) || []).length;
  if (!/^[+()\-.\s\d]{7,20}$/.test(v.phone.trim()) || digits < 7) e.phone = 'Enter a valid phone number.';
  if (v.message.trim().length < 10) e.message = 'Please write at least 10 characters.';
  return e;
}

/**
 * propertyId + propertyName  → locked to that property (property detail page)
 * propertyOptions            → shows a "Property of interest" selector (contact page)
 */
export default function EnquiryForm({ propertyId = null, propertyName = '', propertyOptions = null, compact = false }) {
  const { user } = useAuth();
  const [v, setV] = useState({ fullName: '', email: '', phone: '', contactMethod: 'email', message: '', website: '', propertyId: propertyId ? String(propertyId) : '' });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle'); // idle | sending | done | error
  const [serverMsg, setServerMsg] = useState('');
  const [ref, setRef] = useState('');
  const sending = useRef(false); // synchronous guard against double-click/double-Enter
  const statusRef = useRef(null);

  useEffect(() => {
    if (user) setV((s) => ({ ...s, fullName: s.fullName || user.fullName || '', email: s.email || user.email || '', phone: s.phone || user.phone || '' }));
  }, [user]);
  useEffect(() => { if (propertyId) setV((s) => ({ ...s, propertyId: String(propertyId) })); }, [propertyId]);
  useEffect(() => { if (status === 'done' || status === 'error') statusRef.current?.focus(); }, [status]);

  const set = (k) => (e) => { setV((s) => ({ ...s, [k]: e.target.value })); if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined })); };

  async function submit(e) {
    e.preventDefault();
    if (sending.current) return;
    const errs = check(v);
    setErrors(errs);
    if (Object.keys(errs).length) { document.getElementById(`enq-${Object.keys(errs)[0]}`)?.focus(); return; }
    sending.current = true; setStatus('sending'); setServerMsg('');
    try {
      const r = await api.post('/api/enquiries', {
        fullName: v.fullName.trim(), email: v.email.trim(), phone: v.phone.trim(), contactMethod: v.contactMethod,
        message: v.message.trim(), website: v.website, propertyId: v.propertyId ? Number(v.propertyId) : null,
      });
      setRef(r.reference); setStatus('done');
    } catch (err) {
      if (err instanceof ApiError && err.fields && Object.keys(err.fields).length) setErrors(err.fields);
      setServerMsg(err.message || 'Something went wrong.'); setStatus('error');
    } finally { sending.current = false; }
  }

  if (status === 'done') {
    return (
      <div className="enq enq--done" role="status" tabIndex={-1} ref={statusRef}>
        <p className="eyebrow">Enquiry received</p>
        <h3>Thank you, {v.fullName.split(' ')[0]}.</h3>
        <p>We have your enquiry{propertyName ? <> about <strong>{propertyName}</strong></> : ''} and will respond by {v.contactMethod === 'phone' ? 'phone' : v.contactMethod === 'whatsapp' ? 'WhatsApp' : 'email'}.</p>
        <p className="muted">Reference <strong>{ref}</strong></p>
        {user && <p className="muted">You can follow its status in your account.</p>}
      </div>
    );
  }

  const F = ({ id, label, error, children }) => (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={`enq-${id}`}>{label}</label>
      {children}
      {error && <p className="field__error" id={`enq-${id}-err`} role="alert">{error}</p>}
    </div>
  );

  return (
    <form className={`enq ${compact ? 'enq--compact' : ''}`} onSubmit={submit} noValidate aria-busy={status === 'sending'}>
      {status === 'error' && <div className="alert alert--error" role="alert" tabIndex={-1} ref={statusRef}>{serverMsg}</div>}
      <F id="fullName" label="Full name" error={errors.fullName}><input id="enq-fullName" autoComplete="name" value={v.fullName} onChange={set('fullName')} aria-invalid={!!errors.fullName} aria-describedby={errors.fullName ? 'enq-fullName-err' : undefined} maxLength={120} /></F>
      <div className="field-row">
        <F id="email" label="Email address" error={errors.email}><input id="enq-email" type="email" autoComplete="email" value={v.email} onChange={set('email')} aria-invalid={!!errors.email} maxLength={255} /></F>
        <F id="phone" label="Phone number" error={errors.phone}><input id="enq-phone" type="tel" autoComplete="tel" value={v.phone} onChange={set('phone')} aria-invalid={!!errors.phone} maxLength={20} placeholder="+00 000 000 0000" /></F>
      </div>
      {propertyOptions ? (
        <F id="propertyId" label="Property of interest" error={errors.propertyId}>
          <select id="enq-propertyId" value={v.propertyId} onChange={set('propertyId')}>
            <option value="">General enquiry</option>
            {propertyOptions.map((o) => <option key={o.id} value={o.id}>{o.name} — {o.city}</option>)}
          </select>
        </F>
      ) : (
        <div className="field"><label htmlFor="enq-property">Property of interest</label><input id="enq-property" value={propertyName} readOnly tabIndex={-1} className="is-readonly" /></div>
      )}
      <F id="contactMethod" label="Preferred contact method">
        <select id="enq-contactMethod" value={v.contactMethod} onChange={set('contactMethod')}>
          <option value="email">Email</option><option value="phone">Phone call</option><option value="whatsapp">WhatsApp</option>
        </select>
      </F>
      <F id="message" label="Message" error={errors.message}><textarea id="enq-message" rows={compact ? 4 : 5} value={v.message} onChange={set('message')} aria-invalid={!!errors.message} maxLength={2000} placeholder="Tell us what you would like to know, or when you would like to visit." /></F>
      {/* Honeypot — hidden from people and assistive tech; bots fill it in. */}
      <div className="hp" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={v.website} onChange={set('website')} /></label></div>
      <button className="btn btn--dark btn--block" type="submit" disabled={status === 'sending'}>{status === 'sending' ? 'Sending…' : 'Send enquiry'}</button>
      <p className="muted small">By sending this form you agree to be contacted about your enquiry. See our privacy policy.</p>
    </form>
  );
}
