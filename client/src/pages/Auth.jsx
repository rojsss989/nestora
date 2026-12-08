import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api, ApiError } from '../lib/api.js';

export function Shell({ title, eyebrow, children, foot }) {
  return (<div className="auth wrap"><Seo title={title} noindex /><div className="auth__card"><p className="eyebrow">{eyebrow}</p><h1 className="h2">{title}</h1>{children}{foot && <p className="auth__foot">{foot}</p>}</div></div>);
}
export const Field = ({ id, label, error, children }) => (<div className={`field ${error ? 'has-error' : ''}`}><label htmlFor={id}>{label}</label>{children}{error && <p className="field__error" role="alert">{error}</p>}</div>);

const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/admin') ? n : '/account');

export function Login() {
  const { login } = useAuth(); const nav = useNavigate(); const [sp] = useSearchParams();
  const [f, setF] = useState({ email: '', password: '' }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); if (busy) return; setBusy(true); setErr('');
    try { await login(f.email.trim(), f.password); nav(safeNext(sp.get('next')), { replace: true }); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }
  return (<Shell title="Sign in" eyebrow="Your account" foot={<>New to Nestora? <Link to={`/register${sp.get('next') ? `?next=${encodeURIComponent(sp.get('next'))}` : ''}`}>Create an account</Link></>}>
    {sp.get('reason') === 'save' && <div className="alert alert--note" role="status">Sign in to save properties to your favourites.</div>}
    {err && <div className="alert alert--error" role="alert">{err}</div>}
    <form onSubmit={submit} noValidate>
      <Field id="l-email" label="Email address"><input id="l-email" type="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
      <Field id="l-pw" label="Password"><input id="l-pw" type="password" autoComplete="current-password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
      <button className="btn btn--dark btn--block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form><p className="small"><Link to="/forgot-password">Forgot your password?</Link></p></Shell>);
}

export function Register() {
  const { register } = useAuth(); const nav = useNavigate(); const [sp] = useSearchParams();
  const [f, setF] = useState({ fullName: '', email: '', phone: '', password: '' }); const [errs, setErrs] = useState({}); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault(); if (busy) return; setBusy(true); setErrs({}); setMsg('');
    try { await register({ ...f, fullName: f.fullName.trim(), email: f.email.trim(), phone: f.phone.trim() }); nav(safeNext(sp.get('next')), { replace: true }); }
    catch (x) { if (x instanceof ApiError) setErrs(x.fields || {}); setMsg(x.message); } finally { setBusy(false); }
  }
  return (<Shell title="Create your account" eyebrow="Join Nestora" foot={<>Already registered? <Link to="/login">Sign in</Link></>}>
    {msg && <div className="alert alert--error" role="alert">{msg}</div>}
    <form onSubmit={submit} noValidate>
      <Field id="r-name" label="Full name" error={errs.fullName}><input id="r-name" autoComplete="name" required value={f.fullName} onChange={set('fullName')} /></Field>
      <Field id="r-email" label="Email address" error={errs.email}><input id="r-email" type="email" autoComplete="email" required value={f.email} onChange={set('email')} /></Field>
      <Field id="r-phone" label="Phone (optional)" error={errs.phone}><input id="r-phone" type="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} /></Field>
      <Field id="r-pw" label="Password" error={errs.password}><input id="r-pw" type="password" autoComplete="new-password" required value={f.password} onChange={set('password')} aria-describedby="r-pw-h" /><p id="r-pw-h" className="muted small">At least 10 characters, with a letter and a number.</p></Field>
      <button className="btn btn--dark btn--block" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
    </form></Shell>);
}

export function Forgot() {
  const [email, setEmail] = useState(''); const [done, setDone] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e) { e.preventDefault(); if (busy) return; setBusy(true); setErr(''); try { const r = await api.post('/api/auth/forgot-password', { email: email.trim() }); setDone(r.message); } catch (x) { setErr(x.message); } finally { setBusy(false); } }
  return (<Shell title="Reset your password" eyebrow="Account help" foot={<Link to="/login">Back to sign in</Link>}>
    {done ? <div className="alert alert--ok" role="status">{done}</div> : (<>{err && <div className="alert alert--error" role="alert">{err}</div>}
      <p>Enter your email and we will send you a link to choose a new password.</p>
      <form onSubmit={submit} noValidate><Field id="f-email" label="Email address"><input id="f-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <button className="btn btn--dark btn--block" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button></form></>)}</Shell>);
}

export function Reset() {
  const [sp] = useSearchParams(); const token = sp.get('token') || '';
  const [pw, setPw] = useState(''); const [done, setDone] = useState(false); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e) { e.preventDefault(); if (busy) return; setBusy(true); setErr(''); try { await api.post('/api/auth/reset-password', { token, password: pw }); setDone(true); } catch (x) { setErr(x.message); } finally { setBusy(false); } }
  return (<Shell title="Choose a new password" eyebrow="Account help">
    {done ? <div className="alert alert--ok" role="status">Your password has been changed. <Link to="/login">Sign in</Link></div>
      : token.length !== 64 ? <div className="alert alert--error" role="alert">This reset link is incomplete. <Link to="/forgot-password">Request a new one</Link></div>
      : (<>{err && <div className="alert alert--error" role="alert">{err}</div>}<form onSubmit={submit} noValidate>
        <Field id="rp" label="New password"><input id="rp" type="password" autoComplete="new-password" required value={pw} onChange={(e) => setPw(e.target.value)} /><p className="muted small">At least 10 characters, with a letter and a number.</p></Field>
        <button className="btn btn--dark btn--block" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button></form></>)}</Shell>);
}
