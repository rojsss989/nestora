import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import PropertyCard from '../components/PropertyCard.jsx';
import { Field } from './Auth.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api, ApiError } from '../lib/api.js';
import { STATUS_LABEL, formatDate } from '../lib/format.js';

function Saved() {
  const { saved } = useAuth(); const [items, setItems] = useState(null);
  useEffect(() => { api.get('/api/me/saved').then((r) => setItems(r.items)).catch(() => setItems([])); }, []);
  const shown = items?.filter((p) => saved.has(p.id)); // un-saving hides the card immediately
  if (!items) return <div className="skeleton" style={{ height: 240 }} />;
  if (!shown.length) return <div className="empty"><h2 className="h3">No saved properties yet</h2><p>Tap the heart on any property to keep it here.</p><Link to="/properties" className="btn btn--dark">Explore Properties</Link></div>;
  return <div className="explore-grid">{shown.map((p, i) => <div key={p.id} className={`explore-grid__item explore-grid__item--${['lg', 'tall'][i % 2]}`}><PropertyCard p={p} size={['lg', 'tall'][i % 2]} /></div>)}</div>;
}
function Enquiries() {
  const [items, setItems] = useState(null);
  useEffect(() => { api.get('/api/me/enquiries').then((r) => setItems(r.items)).catch(() => setItems([])); }, []);
  if (!items) return <div className="skeleton" style={{ height: 200 }} />;
  if (!items.length) return <div className="empty"><h2 className="h3">No enquiries yet</h2><p>When you send an enquiry while signed in, you can follow it here.</p></div>;
  return <ul className="enq-list">{items.map((e) => (<li key={e.id}><div><p className="eyebrow">{formatDate(e.createdAt)} · ENQ-{String(e.id).padStart(6, '0')}</p>
    <h3 className="h4">{e.propertySlug ? <Link to={`/properties/${e.propertySlug}`}>{e.propertyName}</Link> : e.propertyName || 'General enquiry'}</h3><p className="muted">{e.message}</p></div><span className={`status status--${e.status}`}>{STATUS_LABEL[e.status]}</span></li>))}</ul>;
}
function Profile() {
  const { user, setUser } = useAuth(); const [f, setF] = useState({ fullName: user.fullName, phone: user.phone || '' }); const [m, setM] = useState(null); const [errs, setErrs] = useState({});
  const [p, setP] = useState({ currentPassword: '', newPassword: '' }); const [pm, setPm] = useState(null); const [perr, setPerr] = useState({});
  async function save(e) { e.preventDefault(); setM(null); setErrs({}); try { const r = await api.patch('/api/auth/me', { fullName: f.fullName.trim(), phone: f.phone.trim() }); setUser(r.user); setM({ ok: true, t: 'Profile saved.' }); } catch (x) { setErrs(x.fields || {}); setM({ t: x.message }); } }
  async function pass(e) { e.preventDefault(); setPm(null); setPerr({}); try { await api.post('/api/auth/me/password', p); setP({ currentPassword: '', newPassword: '' }); setPm({ ok: true, t: 'Password changed. Other devices have been signed out.' }); } catch (x) { setPerr(x instanceof ApiError ? x.fields : {}); setPm({ t: x.message }); } }
  return (<div className="two-col">
    <form onSubmit={save} noValidate><h2 className="h3">Your details</h2>{m && <div className={`alert ${m.ok ? 'alert--ok' : 'alert--error'}`} role="status">{m.t}</div>}
      <Field id="p-email" label="Email"><input id="p-email" value={user.email} readOnly className="is-readonly" /></Field>
      <Field id="p-name" label="Full name" error={errs.fullName}><input id="p-name" value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></Field>
      <Field id="p-phone" label="Phone" error={errs.phone}><input id="p-phone" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
      <button className="btn btn--dark">Save changes</button></form>
    <form onSubmit={pass} noValidate><h2 className="h3">Change password</h2>{pm && <div className={`alert ${pm.ok ? 'alert--ok' : 'alert--error'}`} role="status">{pm.t}</div>}
      <Field id="pw-c" label="Current password" error={perr.currentPassword}><input id="pw-c" type="password" autoComplete="current-password" value={p.currentPassword} onChange={(e) => setP({ ...p, currentPassword: e.target.value })} /></Field>
      <Field id="pw-n" label="New password" error={perr.newPassword}><input id="pw-n" type="password" autoComplete="new-password" value={p.newPassword} onChange={(e) => setP({ ...p, newPassword: e.target.value })} /></Field>
      <button className="btn btn--outline">Update password</button></form></div>);
}

export default function Account() {
  const { user, ready, logout } = useAuth(); const [sp, setSp] = useSearchParams(); const tab = sp.get('tab') || 'saved';
  if (!ready) return <div className="wrap page-head"><div className="skeleton" style={{ height: 80 }} /></div>;
  if (!user) return <Navigate to="/login?next=/account" replace />;
  const tabs = [['saved', 'Saved properties'], ['enquiries', 'Enquiries'], ['profile', 'Profile']];
  return (<>
    <Seo title="Your account" noindex />
    <div className="page-head wrap"><p className="eyebrow">Your account</p><h1 className="h1">Welcome, {user.fullName.split(' ')[0]}</h1></div>
    <div className="wrap account">
      <div className="tabs" role="tablist" aria-label="Account sections">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={`tab ${tab === k ? 'is-on' : ''}`} onClick={() => setSp(k === 'saved' ? {} : { tab: k })}>{l}</button>)}
        <button className="tab tab--out" onClick={logout}>Sign out</button></div>
      <div role="tabpanel">{tab === 'enquiries' ? <Enquiries /> : tab === 'profile' ? <Profile /> : <Saved />}</div>
    </div></>);
}
