import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import Logo from '../components/Logo.jsx';
import { api } from '../lib/api.js';
import Dashboard from './Dashboard.jsx';
import Enquiries from './Enquiries.jsx';
import { PropertyList, PropertyEditor } from './Properties.jsx';
import { ArticleList, ArticleEditor } from './Articles.jsx';

const Ctx = createContext(null);
export const useAdmin = () => useContext(Ctx);

function Login({ onDone }) {
  const [f, setF] = useState({ email: '', password: '' }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); if (busy) return; setBusy(true); setErr('');
    try { const r = await api.post('/api/admin/auth/login', f); onDone(r.admin); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }
  return (
    <div className="adm-login"><Seo title="Admin sign in" noindex />
      <form className="adm-login__card" onSubmit={submit}>
        <Logo /><p className="eyebrow">Administration</p><h1 className="h3">Sign in</h1>
        {err && <div className="alert alert--error" role="alert">{err}</div>}
        <div className="field"><label htmlFor="a-email">Email</label><input id="a-email" type="email" autoComplete="username" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div className="field"><label htmlFor="a-pw">Password</label><input id="a-pw" type="password" autoComplete="current-password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
        <button className="btn btn--dark btn--block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="muted small">Authorised staff only. Access is verified on the server.</p>
      </form></div>
  );
}

export default function AdminApp() {
  const [admin, setAdmin] = useState(undefined); // undefined = checking, null = signed out
  const nav = useNavigate();
  useEffect(() => { api.get('/api/admin/auth/me').then((r) => setAdmin(r.admin)).catch(() => setAdmin(null)); }, []);
  const logout = useCallback(async () => { await api.post('/api/admin/auth/logout').catch(() => {}); setAdmin(null); nav('/admin/login'); }, [nav]);
  // Any admin API call that comes back 401 drops the user to the login screen.
  const guard = useCallback((e) => { if (e?.status === 401) { setAdmin(null); nav('/admin/login'); return true; } return false; }, [nav]);

  if (admin === undefined) return <div className="adm-loading">Checking session…</div>;
  if (admin === null) return <Routes><Route path="login" element={<Login onDone={(a) => { setAdmin(a); nav('/admin'); }} />} /><Route path="*" element={<Navigate to="/admin/login" replace />} /></Routes>;

  return (
    <Ctx.Provider value={{ admin, guard }}>
      <div className="adm"><Seo title="Admin" noindex />
        <aside className="adm__side"><Link to="/admin" className="adm__brand"><Logo /></Link>
          <nav aria-label="Admin"><NavLink end to="/admin">Dashboard</NavLink><NavLink to="/admin/enquiries">Enquiries</NavLink><NavLink to="/admin/properties">Properties</NavLink><NavLink to="/admin/articles">Articles</NavLink></nav>
          <div className="adm__foot"><p className="small">{admin.fullName}<br /><span className="muted">{admin.email}</span></p><Link to="/" className="link-quiet">View website</Link><button className="btn btn--outline btn--sm" onClick={logout}>Sign out</button></div></aside>
        <main className="adm__main" id="main">
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="enquiries" element={<Enquiries />} />
            <Route path="properties" element={<PropertyList />} />
            <Route path="properties/new" element={<PropertyEditor />} />
            <Route path="properties/:id" element={<PropertyEditor />} />
            <Route path="articles" element={<ArticleList />} />
            <Route path="articles/new" element={<ArticleEditor />} />
            <Route path="articles/:id" element={<ArticleEditor />} />
            <Route path="login" element={<Navigate to="/admin" replace />} />
            <Route path="*" element={<p>Page not found.</p>} />
          </Routes>
        </main>
      </div>
    </Ctx.Provider>
  );
}
