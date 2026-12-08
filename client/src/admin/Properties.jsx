import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, qs } from '../lib/api.js';
import { useAdmin } from './AdminApp.jsx';
import { formatPrice, typeLabel } from '../lib/format.js';

export function PropertyList() {
  const { guard } = useAdmin(); const [items, setItems] = useState(null); const [f, setF] = useState({ q: '', status: '' }); const [err, setErr] = useState('');
  const load = useCallback(() => api.get(`/api/admin/properties${qs(f)}`).then((r) => setItems(r.items)).catch((e) => guard(e) || setErr(e.message)), [f, guard]);
  useEffect(() => { load(); }, [load]);
  async function toggle(p) { try { await api.patch(`/api/admin/properties/${p.id}/status`, { status: p.status === 'published' ? 'draft' : 'published' }); load(); } catch (e) { guard(e) || alert(e.message); } }
  async function remove(p) { if (!window.confirm(`Permanently delete “${p.name}”, its images and saved-by-members links? Enquiries are kept.`)) return; try { await api.del(`/api/admin/properties/${p.id}`); load(); } catch (e) { guard(e) || alert(e.message); } }
  return (<>
    <div className="adm-head"><h1 className="h2">Properties</h1><Link to="/admin/properties/new" className="btn btn--dark">Add property</Link></div>
    <div className="toolbar"><div className="field"><label htmlFor="pq">Search</label><input id="pq" type="search" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} /></div>
      <div className="field"><label htmlFor="ps">Status</label><select id="ps" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">All</option><option value="published">Published</option><option value="draft">Draft</option></select></div></div>
    {err && <div className="alert alert--error">{err}</div>}
    {!items ? <div className="skeleton" style={{ height: 240 }} /> : items.length === 0 ? <p className="empty">No properties yet.</p> : (
      <div className="table-wrap"><table className="table"><thead><tr><th>Property</th><th>Price</th><th>Status</th><th>Enquiries</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
        {items.map((p) => <tr key={p.id}><td><div className="prow">{p.coverUrl ? <img src={p.coverUrl} alt="" /> : <span className="prow__none" />}<div><Link to={`/admin/properties/${p.id}`}><strong>{p.name}</strong></Link><br /><span className="muted">{typeLabel(p.type)} · {p.city}</span>{p.isDemo && <span className="tag tag--inline">Sample</span>}{p.featured && <span className="tag tag--inline">Featured</span>}</div></div></td>
          <td>{formatPrice(p.price, p.currency)}</td><td><span className={`status status--${p.status === 'published' ? 'ok' : 'new'}`}>{p.status === 'published' ? 'Published' : 'Draft'}</span></td><td>{p.enquiryCount}</td>
          <td className="actions"><Link className="link-quiet" to={`/admin/properties/${p.id}`}>Edit</Link><button className="linkbtn" onClick={() => toggle(p)}>{p.status === 'published' ? 'Unpublish' : 'Publish'}</button><button className="linkbtn linkbtn--danger" onClick={() => remove(p)}>Delete</button></td></tr>)}
      </tbody></table></div>)}</>);
}

const EMPTY = { name: '', city: '', locality: '', country: '', type: 'apartment', price: '', currency: 'USD', bedrooms: 1, bathrooms: 1, areaSqft: '', summary: '', description: '', highlightsText: '', amenitiesText: '', videoUrl: '', featured: false, status: 'draft' };
const lines = (t) => t.split('\n').map((x) => x.trim()).filter(Boolean);

export function PropertyEditor() {
  const { id } = useParams(); const nav = useNavigate(); const { guard } = useAdmin();
  const [v, setV] = useState(EMPTY); const [images, setImages] = useState([]); const [loaded, setLoaded] = useState(!id);
  const [errs, setErrs] = useState({}); const [msg, setMsg] = useState(null); const [busy, setBusy] = useState(false); const [imgBusy, setImgBusy] = useState(false); const [url, setUrl] = useState(''); const fileRef = useRef(null);

  const apply = (p) => { setV({ name: p.name, city: p.city, locality: p.locality || '', country: p.country || '', type: p.type, price: p.price, currency: p.currency, bedrooms: p.bedrooms, bathrooms: p.bathrooms, areaSqft: p.areaSqft, summary: p.summary || '', description: p.description || '', highlightsText: p.highlights.join('\n'), amenitiesText: p.amenities.join('\n'), videoUrl: p.videoUrl || '', featured: p.featured, status: p.status }); setImages(p.images); };
  useEffect(() => { if (id) api.get(`/api/admin/properties/${id}`).then((r) => { apply(r.property); setLoaded(true); }).catch((e) => guard(e) || setMsg({ t: e.message })); }, [id, guard]);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const payload = (status) => ({ ...v, status, highlights: lines(v.highlightsText), amenities: lines(v.amenitiesText), locality: v.locality || null, country: v.country || null, summary: v.summary || null, description: v.description || null, videoUrl: v.videoUrl || null });
  async function save(status = v.status) {
    if (busy) return; setBusy(true); setErrs({}); setMsg(null);
    try {
      if (id) { const r = await api.put(`/api/admin/properties/${id}`, payload(status)); apply(r.property); setMsg({ ok: true, t: status === 'published' ? 'Saved and published.' : 'Saved.' }); }
      else { const r = await api.post('/api/admin/properties', payload('draft')); nav(`/admin/properties/${r.property.id}`, { replace: true, state: { created: true } }); }
    } catch (e) { if (guard(e)) return; setErrs(e.fields || {}); setMsg({ t: e.message }); window.scrollTo({ top: 0, behavior: 'smooth' }); } finally { setBusy(false); }
  }
  async function imgAction(fn) { setImgBusy(true); setMsg(null); try { const r = await fn(); if (r?.property) setImages(r.property.images); return r; } catch (e) { if (!guard(e)) setMsg({ t: e.message }); } finally { setImgBusy(false); } }
  const upload = async (e) => { const files = [...e.target.files]; e.target.value = ''; if (!files.length) return; const fd = new FormData(); files.forEach((f) => fd.append('images', f)); const r = await imgAction(() => api.upload(`/api/admin/properties/${id}/images`, fd)); if (r?.rejected) setMsg({ t: `${r.rejected} file(s) were not valid images and were rejected.` }); };
  const addUrl = async (e) => { e.preventDefault(); if (!url.trim()) return; const r = await imgAction(() => api.post(`/api/admin/properties/${id}/images/url`, { url: url.trim() })); if (r) setUrl(''); };
  const move = (i, d) => { const ids = images.map((x) => x.id); const j = i + d; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; imgAction(() => api.put(`/api/admin/properties/${id}/images-order`, { ids })); };

  if (!loaded) return <div className="skeleton" style={{ height: 300 }} />;
  const Fld = ({ k, label, children, wide }) => <div className={`field ${errs[k] ? 'has-error' : ''} ${wide ? 'field--wide' : ''}`}><label htmlFor={`pe-${k}`}>{label}</label>{children}{errs[k] && <p className="field__error" role="alert">{errs[k]}</p>}</div>;
  return (<>
    <div className="adm-head"><h1 className="h2">{id ? 'Edit property' : 'New property'}</h1><Link to="/admin/properties" className="link-quiet">← All properties</Link></div>
    {msg && <div className={`alert ${msg.ok ? 'alert--ok' : 'alert--error'}`} role="status">{msg.t}</div>}
    {!id && <div className="alert alert--note">Save the details first as a draft. You can then upload images and publish.</div>}
    <form className="form-grid" onSubmit={(e) => { e.preventDefault(); save(); }} noValidate>
      <Fld k="name" label="Property name" wide><input id="pe-name" value={v.name} onChange={set('name')} maxLength={160} /></Fld>
      <Fld k="city" label="City"><input id="pe-city" value={v.city} onChange={set('city')} /></Fld><Fld k="locality" label="Locality / neighbourhood"><input id="pe-locality" value={v.locality} onChange={set('locality')} /></Fld>
      <Fld k="country" label="Country"><input id="pe-country" value={v.country} onChange={set('country')} /></Fld>
      <Fld k="type" label="Type"><select id="pe-type" value={v.type} onChange={set('type')}>{['apartment', 'villa', 'penthouse', 'townhouse', 'other'].map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}</select></Fld>
      <Fld k="price" label="Price"><input id="pe-price" type="number" min="0" value={v.price} onChange={set('price')} /></Fld>
      <Fld k="currency" label="Currency"><select id="pe-currency" value={v.currency} onChange={set('currency')}>{['USD', 'EUR', 'GBP', 'INR', 'AED', 'SGD', 'AUD', 'CAD'].map((c) => <option key={c}>{c}</option>)}</select></Fld>
      <Fld k="bedrooms" label="Bedrooms"><input id="pe-bedrooms" type="number" min="0" value={v.bedrooms} onChange={set('bedrooms')} /></Fld><Fld k="bathrooms" label="Bathrooms"><input id="pe-bathrooms" type="number" min="0" value={v.bathrooms} onChange={set('bathrooms')} /></Fld>
      <Fld k="areaSqft" label="Area (sq ft)"><input id="pe-areaSqft" type="number" min="0" value={v.areaSqft} onChange={set('areaSqft')} /></Fld>
      <Fld k="summary" label="Short summary (max 300)" wide><input id="pe-summary" value={v.summary} onChange={set('summary')} maxLength={300} /></Fld>
      <Fld k="description" label="Description (blank line = new paragraph)" wide><textarea id="pe-description" rows={7} value={v.description} onChange={set('description')} /></Fld>
      <Fld k="highlightsText" label="Highlights (one per line, max 10)"><textarea id="pe-highlightsText" rows={5} value={v.highlightsText} onChange={set('highlightsText')} /></Fld>
      <Fld k="amenitiesText" label="Amenities (one per line)"><textarea id="pe-amenitiesText" rows={5} value={v.amenitiesText} onChange={set('amenitiesText')} /></Fld>
      <Fld k="videoUrl" label="Video tour URL (optional, .mp4/.webm plays inline)" wide><input id="pe-videoUrl" type="url" value={v.videoUrl} onChange={set('videoUrl')} placeholder="https://" /></Fld>
      <label className="check field--wide"><input type="checkbox" checked={v.featured} onChange={set('featured')} /> Featured on the homepage</label>
      <div className="form-actions field--wide">
        <button className="btn btn--dark" disabled={busy}>{busy ? 'Saving…' : id ? 'Save changes' : 'Save as draft'}</button>
        {id && (v.status === 'published' ? <button type="button" className="btn btn--outline" disabled={busy} onClick={() => save('draft')}>Unpublish</button> : <button type="button" className="btn btn--bronze" disabled={busy} onClick={() => save('published')}>Save &amp; publish</button>)}
        {id && <span className={`status status--${v.status === 'published' ? 'ok' : 'new'}`}>{v.status === 'published' ? 'Published' : 'Draft'}</span>}
      </div>
    </form>

    {id && (<section className="images" aria-labelledby="img-h"><h2 id="img-h" className="h3">Images</h2>
      <p className="muted small">The first image (marked Cover) is used on listings. JPEG, PNG or WebP, up to 8 MB each.</p>
      <div className="images__add">
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={upload} />
        <button type="button" className="btn btn--dark" disabled={imgBusy} onClick={() => fileRef.current?.click()}>{imgBusy ? 'Working…' : 'Upload from computer'}</button>
        <form onSubmit={addUrl} className="images__url"><label htmlFor="img-url" className="sr-only">Image URL</label><input id="img-url" type="url" placeholder="…or paste an image URL (https://)" value={url} onChange={(e) => setUrl(e.target.value)} /><button className="btn btn--outline" disabled={imgBusy || !url.trim()}>Add URL</button></form>
      </div>
      {images.length === 0 ? <p className="empty">No images yet. At least one is required to publish.</p> : (
        <ul className="images__grid">{images.map((im, i) => (<li key={im.id}><img src={im.url} alt={im.alt || ''} />{im.isCover && <span className="tag">Cover</span>}
          <div className="images__ctl"><button type="button" className="linkbtn" onClick={() => move(i, -1)} disabled={i === 0 || imgBusy} aria-label="Move earlier">←</button><button type="button" className="linkbtn" onClick={() => move(i, 1)} disabled={i === images.length - 1 || imgBusy} aria-label="Move later">→</button>
            {!im.isCover && <button type="button" className="linkbtn" disabled={imgBusy} onClick={() => imgAction(() => api.patch(`/api/admin/properties/${id}/images/${im.id}`, { isCover: true }))}>Make cover</button>}
            <button type="button" className="linkbtn linkbtn--danger" disabled={imgBusy} onClick={() => window.confirm('Remove this image?') && imgAction(() => api.del(`/api/admin/properties/${id}/images/${im.id}`))}>Remove</button></div></li>))}</ul>)}
    </section>)}
  </>);
}
