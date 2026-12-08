import { useCallback, useEffect, useRef, useState } from 'react';
import { api, qs } from '../lib/api.js';
import { useAdmin } from './AdminApp.jsx';
import { STATUS_LABEL, formatDateTime } from '../lib/format.js';

const STATUSES = ['new', 'contacted', 'in_progress', 'closed'];

function Detail({ id, onChanged, onClose }) {
  const { guard } = useAdmin(); const [d, setD] = useState(null); const [note, setNote] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const load = useCallback(() => api.get(`/api/admin/enquiries/${id}`).then(setD).catch((e) => guard(e) || setMsg(e.message)), [id, guard]);
  useEffect(() => { setD(null); setMsg(''); setNote(''); load(); }, [load]);
  async function setStatus(status) { if (busy) return; setBusy(true); setMsg(''); try { await api.patch(`/api/admin/enquiries/${id}/status`, { status, note: note.trim() || undefined }); setNote(''); await load(); onChanged(); } catch (e) { guard(e) || setMsg(e.message); } finally { setBusy(false); } }
  if (!d) return <aside className="drawer"><p>{msg || 'Loading…'}</p></aside>;
  const e = d.enquiry;
  return (
    <aside className="drawer" aria-label="Enquiry details">
      <button className="drawer__x" onClick={onClose} aria-label="Close details">×</button>
      <p className="eyebrow">ENQ-{String(e.id).padStart(6, '0')} · {formatDateTime(e.createdAt)}</p>
      <h2 className="h3">{e.fullName}</h2>
      <dl className="dl">
        <dt>Email</dt><dd><a href={`mailto:${e.email}`}>{e.email}</a></dd><dt>Phone</dt><dd><a href={`tel:${e.phone}`}>{e.phone}</a></dd>
        <dt>Prefers</dt><dd>{e.contactMethod}</dd><dt>Property</dt><dd>{e.propertyName || 'General enquiry'}</dd><dt>Account</dt><dd>{e.accountEmail || 'Guest'}</dd>
      </dl>
      <h3 className="h4">Message</h3><p className="msg">{e.message}</p>
      <h3 className="h4">Status</h3>
      {msg && <div className="alert alert--error" role="alert">{msg}</div>}
      <div className="chips">{STATUSES.map((s) => <button key={s} disabled={busy} className={`chip ${e.status === s ? 'is-on' : ''}`} aria-pressed={e.status === s} onClick={() => e.status !== s && setStatus(s)}>{STATUS_LABEL[s]}</button>)}</div>
      <div className="field"><label htmlFor="note">Internal note (saved with the next status change)</label><textarea id="note" rows={2} maxLength={1000} value={note} onChange={(x) => setNote(x.target.value)} /></div>
      <h3 className="h4">History</h3>
      <ol className="history">{d.history.map((h) => <li key={h.id}><strong>{STATUS_LABEL[h.toStatus]}</strong> <span className="muted">{formatDateTime(h.createdAt)}{h.changedBy ? ` · ${h.changedBy}` : ''}</span>{h.note && <p>{h.note}</p>}</li>)}</ol>
    </aside>
  );
}

export default function Enquiries() {
  const { guard } = useAdmin();
  const [f, setF] = useState({ status: '', q: '', page: 1 }); const [q, setQ] = useState(''); const [res, setRes] = useState(null); const [err, setErr] = useState(''); const [open, setOpen] = useState(null);
  const t = useRef();
  const load = useCallback(() => { setErr(''); api.get(`/api/admin/enquiries${qs({ ...f, limit: 20 })}`).then(setRes).catch((e) => guard(e) || setErr(e.message)); }, [f, guard]);
  useEffect(() => { load(); }, [load]);
  const onQ = (v) => { setQ(v); clearTimeout(t.current); t.current = setTimeout(() => setF((x) => ({ ...x, q: v, page: 1 })), 350); };
  return (<>
    <h1 className="h2">Enquiries</h1>
    <div className="toolbar">
      <div className="field"><label htmlFor="eq">Search</label><input id="eq" type="search" value={q} onChange={(e) => onQ(e.target.value)} placeholder="Name, email, phone, property, message" /></div>
      <div className="field"><label htmlFor="es">Status</label><select id="es" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value, page: 1 })}><option value="">All</option>{STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></div>
    </div>
    {err && <div className="alert alert--error">{err}</div>}
    {!res ? <div className="skeleton" style={{ height: 240 }} /> : res.items.length === 0 ? <p className="empty">No enquiries match.</p> : (
      <div className="table-wrap"><table className="table"><thead><tr><th>Received</th><th>Name</th><th>Property</th><th>Contact</th><th>Status</th></tr></thead><tbody>
        {res.items.map((e) => <tr key={e.id} className={open === e.id ? 'is-sel' : ''}><td>{formatDateTime(e.createdAt)}</td><td><button className="linkbtn" onClick={() => setOpen(e.id)}>{e.fullName}</button></td><td>{e.propertyName || <span className="muted">General</span>}</td><td>{e.email}<br /><span className="muted">{e.phone}</span></td><td><span className={`status status--${e.status}`}>{STATUS_LABEL[e.status]}</span></td></tr>)}
      </tbody></table></div>)}
    {res && res.pages > 1 && <nav className="pager" aria-label="Pagination"><button className="btn btn--outline btn--sm" disabled={f.page <= 1} onClick={() => setF({ ...f, page: f.page - 1 })}>Previous</button><span>Page {f.page} of {res.pages}</span><button className="btn btn--outline btn--sm" disabled={f.page >= res.pages} onClick={() => setF({ ...f, page: f.page + 1 })}>Next</button></nav>}
    {open && <Detail id={open} onChanged={load} onClose={() => setOpen(null)} />}
  </>);
}
