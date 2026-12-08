import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAdmin } from './AdminApp.jsx';
import { CATEGORY_LABEL, formatDate } from '../lib/format.js';

export function ArticleList() {
  const { guard } = useAdmin(); const [items, setItems] = useState(null);
  const load = () => api.get('/api/admin/articles').then((r) => setItems(r.items)).catch((e) => guard(e));
  useEffect(() => { load(); }, []); // eslint-disable-line
  async function remove(a) { if (!window.confirm(`Delete “${a.title}”?`)) return; try { await api.del(`/api/admin/articles/${a.id}`); load(); } catch (e) { guard(e) || alert(e.message); } }
  return (<><div className="adm-head"><h1 className="h2">Articles</h1><Link to="/admin/articles/new" className="btn btn--dark">New article</Link></div>
    {!items ? <div className="skeleton" style={{ height: 200 }} /> : items.length === 0 ? <p className="empty">No articles yet.</p> :
      <div className="table-wrap"><table className="table"><thead><tr><th>Title</th><th>Topic</th><th>Status</th><th>Updated</th><th /></tr></thead><tbody>{items.map((a) => <tr key={a.id}><td><Link to={`/admin/articles/${a.id}`}><strong>{a.title}</strong></Link></td><td>{CATEGORY_LABEL[a.category]}</td><td><span className={`status status--${a.status === 'published' ? 'ok' : 'new'}`}>{a.status}</span></td><td>{formatDate(a.updatedAt)}</td><td className="actions"><Link className="link-quiet" to={`/admin/articles/${a.id}`}>Edit</Link><button className="linkbtn linkbtn--danger" onClick={() => remove(a)}>Delete</button></td></tr>)}</tbody></table></div>}</>);
}

export function ArticleEditor() {
  const { id } = useParams(); const nav = useNavigate(); const { guard } = useAdmin(); const fileRef = useRef(null);
  const [v, setV] = useState({ title: '', category: 'buying-guide', excerpt: '', body: '', coverUrl: '', status: 'draft' }); const [ok, setOk] = useState(!id); const [msg, setMsg] = useState(null); const [errs, setErrs] = useState({}); const [busy, setBusy] = useState(false);
  useEffect(() => { if (id) api.get(`/api/admin/articles/${id}`).then((r) => { const a = r.article; setV({ ...a, excerpt: a.excerpt || '', coverUrl: a.coverUrl || '' }); setOk(true); }).catch((e) => guard(e) || setMsg({ t: e.message })); }, [id, guard]);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  async function save(status) {
    if (busy) return; setBusy(true); setMsg(null); setErrs({});
    const body = { title: v.title, category: v.category, excerpt: v.excerpt || null, body: v.body, coverUrl: v.coverUrl || null, status: status || v.status };
    try { if (id) { await api.put(`/api/admin/articles/${id}`, body); setV((x) => ({ ...x, status: body.status })); setMsg({ ok: true, t: 'Saved.' }); } else { const r = await api.post('/api/admin/articles', body); nav(`/admin/articles/${r.id}`, { replace: true }); } }
    catch (e) { if (!guard(e)) { setErrs(e.fields || {}); setMsg({ t: e.message }); } } finally { setBusy(false); }
  }
  async function cover(e) { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const fd = new FormData(); fd.append('images', f); try { const r = await api.upload('/api/admin/uploads', fd); setV((x) => ({ ...x, coverUrl: r.urls[0] })); } catch (x) { guard(x) || setMsg({ t: x.message }); } }
  if (!ok) return <div className="skeleton" style={{ height: 300 }} />;
  return (<><div className="adm-head"><h1 className="h2">{id ? 'Edit article' : 'New article'}</h1><Link to="/admin/articles" className="link-quiet">← All articles</Link></div>
    {msg && <div className={`alert ${msg.ok ? 'alert--ok' : 'alert--error'}`} role="status">{msg.t}</div>}
    <form className="form-grid" onSubmit={(e) => { e.preventDefault(); save(); }} noValidate>
      <div className={`field field--wide ${errs.title ? 'has-error' : ''}`}><label htmlFor="at">Title</label><input id="at" value={v.title} onChange={set('title')} maxLength={200} />{errs.title && <p className="field__error">{errs.title}</p>}</div>
      <div className="field"><label htmlFor="ac">Topic</label><select id="ac" value={v.category} onChange={set('category')}>{Object.entries(CATEGORY_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
      <div className="field field--wide"><label htmlFor="ae">Excerpt</label><input id="ae" value={v.excerpt} onChange={set('excerpt')} maxLength={400} /></div>
      <div className={`field field--wide ${errs.body ? 'has-error' : ''}`}><label htmlFor="ab">Body — blank line starts a paragraph; start a line with “## ” for a subheading</label><textarea id="ab" rows={16} value={v.body} onChange={set('body')} />{errs.body && <p className="field__error">{errs.body}</p>}</div>
      <div className="field field--wide"><label htmlFor="au">Cover image URL (or upload)</label><div className="images__url"><input id="au" value={v.coverUrl} onChange={set('coverUrl')} placeholder="https://… or /uploads/…" /><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={cover} /><button type="button" className="btn btn--outline" onClick={() => fileRef.current?.click()}>Upload</button></div>{v.coverUrl && <img className="adm-cover" src={v.coverUrl} alt="" />}</div>
      <div className="form-actions field--wide"><button className="btn btn--dark" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        {v.status === 'published' ? <button type="button" className="btn btn--outline" disabled={busy} onClick={() => save('draft')}>Unpublish</button> : <button type="button" className="btn btn--bronze" disabled={busy} onClick={() => save('published')}>Save &amp; publish</button>}
        <span className={`status status--${v.status === 'published' ? 'ok' : 'new'}`}>{v.status}</span></div></form></>);
}
