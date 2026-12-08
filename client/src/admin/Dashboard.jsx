import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAdmin } from './AdminApp.jsx';
import { STATUS_LABEL } from '../lib/format.js';

const Tile = ({ n, label, to, tone }) => { const c = <><span className="tile__n">{n}</span><span>{label}</span></>; return to ? <Link to={to} className={`tile ${tone || ''}`}>{c}</Link> : <div className={`tile ${tone || ''}`}>{c}</div>; };

export default function Dashboard() {
  const { guard } = useAdmin(); const [s, setS] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { api.get('/api/admin/stats').then(setS).catch((e) => { if (!guard(e)) setErr(e.message); }); }, [guard]);
  if (err) return <div className="alert alert--error">{err}</div>;
  if (!s) return <div className="skeleton" style={{ height: 300 }} />;
  // fill missing days so the chart is continuous
  const days = []; for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const key = d.toLocaleDateString('en-CA'); const hit = s.daily.find((x) => new Date(x.day).toLocaleDateString('en-CA') === key); days.push({ key, n: hit ? hit.n : 0 }); }
  const max = Math.max(1, ...days.map((d) => d.n));
  return (<>
    <h1 className="h2">Dashboard</h1>
    <section className="tiles" aria-label="Enquiries"><Tile n={s.enquiries.new} label="New enquiries" to="/admin/enquiries" tone="tile--hot" /><Tile n={s.enquiries.in_progress} label="In progress" /><Tile n={s.enquiries.last7Days} label="Received in last 7 days" /><Tile n={s.enquiries.total} label="Total enquiries" /></section>
    <section className="tiles" aria-label="Properties"><Tile n={s.properties.published} label="Published properties" to="/admin/properties" /><Tile n={s.properties.draft} label="Drafts" /><Tile n={s.properties.featured} label="Featured" /><Tile n={s.users.total - s.users.admins} label="Registered members" /></section>
    {s.properties.demo > 0 && <div className="alert alert--note">{s.properties.demo} sample (demo) properties are in the database. Remove them before launch with <code>npm run seed:demo -- --remove</code> in the server folder.</div>}
    <div className="adm-cols">
      <section><h2 className="h4">Enquiries, last 14 days</h2><div className="bars" role="img" aria-label={`Enquiries per day, last 14 days: ${days.map((d) => d.n).join(', ')}`}>{days.map((d) => <div key={d.key} className="bars__col" title={`${d.key}: ${d.n}`}><span style={{ height: `${(d.n / max) * 100}%` }} /><i>{d.key.slice(8)}</i></div>)}</div></section>
      <section><h2 className="h4">By status</h2><ul className="plain">{['new', 'contacted', 'in_progress', 'closed'].map((k) => <li key={k}><span className={`status status--${k}`}>{STATUS_LABEL[k]}</span> <strong>{s.enquiries[k]}</strong></li>)}</ul>
        <h2 className="h4">Most-enquired properties</h2>{s.topProperties.length ? <ol className="plain">{s.topProperties.map((p) => <li key={p.name}>{p.name} — <strong>{p.n}</strong></li>)}</ol> : <p className="muted">No property enquiries yet.</p>}
        <p className="muted small">Saved properties across all members: {s.savedProperties}</p></section>
    </div></>);
}
