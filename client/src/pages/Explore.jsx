import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import PropertyCard from '../components/PropertyCard.jsx';
import { api, qs } from '../lib/api.js';
import { typeLabel } from '../lib/format.js';

const PAGE_SIZE = 8;
const KEYS = ['q', 'city', 'type', 'minPrice', 'maxPrice', 'minBeds', 'minBaths', 'minArea', 'maxArea', 'sort'];
const TYPES = ['apartment', 'villa', 'penthouse', 'townhouse', 'other'];
const SIZES = ['lg', 'tall', 'tall', 'lg'];

export default function Explore() {
  const [sp, setSp] = useSearchParams();
  const [meta, setMeta] = useState(null);
  const [res, setRes] = useState(null);
  const [error, setError] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const urlVals = useMemo(() => Object.fromEntries(KEYS.map((k) => [k, sp.get(k) || ''])), [sp]);
  const page = Math.max(1, Number(sp.get('page')) || 1);

  // Text/number inputs are edited locally and pushed to the URL after a short pause.
  const [draft, setDraft] = useState(urlVals);
  useEffect(() => setDraft(urlVals), [urlVals]);
  const timer = useRef();
  const push = (patch, { resetPage = true } = {}) => {
    const next = new URLSearchParams(sp);
    Object.entries(patch).forEach(([k, v]) => (v === '' || v == null ? next.delete(k) : next.set(k, v)));
    if (resetPage) next.delete('page');
    setSp(next, { replace: true });
  };
  const typed = (k) => (e) => { const v = e.target.value; setDraft((d) => ({ ...d, [k]: v })); clearTimeout(timer.current); timer.current = setTimeout(() => push({ [k]: v }), 400); };
  const chosen = (k) => (e) => push({ [k]: e.target.value });

  useEffect(() => { api.get('/api/properties/filters').then(setMeta).catch(() => {}); }, []);

  useEffect(() => {
    const c = new AbortController();
    setError(''); setRes((r) => (r ? { ...r, loading: true } : null));
    const params = { ...urlVals, page, limit: PAGE_SIZE };
    api.get(`/api/properties${qs(params)}`, c.signal).then((r) => setRes({ ...r, loading: false })).catch((e) => { if (e.name !== 'AbortError') { setError(e.message); setRes(null); } });
    return () => c.abort();
  }, [urlVals, page]);

  const active = KEYS.filter((k) => k !== 'sort' && urlVals[k]).length;
  const clear = () => { clearTimeout(timer.current); const n = new URLSearchParams(); if (urlVals.sort) n.set('sort', urlVals.sort); setSp(n); };
  const goPage = (n) => { const next = new URLSearchParams(sp); n > 1 ? next.set('page', n) : next.delete('page'); setSp(next); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  return (
    <>
      <Seo title="Explore Properties" description="Search Nestora's collection of apartments, villas, penthouses and townhouses by location, price, size and bedrooms." />
      <div className="page-head wrap">
        <p className="eyebrow">The Collection</p>
        <h1 className="h1">Explore Properties</h1>
      </div>

      <div className="wrap explore">
        <button className="btn btn--outline explore__toggle" aria-expanded={filtersOpen} aria-controls="filters" onClick={() => setFiltersOpen((o) => !o)}>{filtersOpen ? 'Hide filters' : `Filters${active ? ` (${active})` : ''}`}</button>

        <form id="filters" className={`filters ${filtersOpen ? 'is-open' : ''}`} onSubmit={(e) => e.preventDefault()} role="search" aria-label="Filter properties">
          <div className="field"><label htmlFor="f-q">Search</label><input id="f-q" type="search" value={draft.q} onChange={typed('q')} placeholder="City, locality or name" /></div>
          <div className="field"><label htmlFor="f-city">Location</label>
            <select id="f-city" value={urlVals.city} onChange={chosen('city')}><option value="">All locations</option>{meta?.cities.map((c) => <option key={c.city} value={c.city}>{c.city} ({c.n})</option>)}</select></div>
          <fieldset className="field"><legend>Property type</legend>
            <div className="chips">
              <button type="button" className={`chip ${!urlVals.type ? 'is-on' : ''}`} aria-pressed={!urlVals.type} onClick={() => push({ type: '' })}>All</button>
              {TYPES.filter((t) => !meta || meta.types.some((x) => x.type === t)).map((t) => <button type="button" key={t} className={`chip ${urlVals.type === t ? 'is-on' : ''}`} aria-pressed={urlVals.type === t} onClick={() => push({ type: urlVals.type === t ? '' : t })}>{typeLabel(t)}</button>)}
            </div></fieldset>
          <div className="field-row"><div className="field"><label htmlFor="f-minp">Min price</label><input id="f-minp" inputMode="numeric" type="number" min="0" value={draft.minPrice} onChange={typed('minPrice')} placeholder="Any" /></div>
            <div className="field"><label htmlFor="f-maxp">Max price</label><input id="f-maxp" inputMode="numeric" type="number" min="0" value={draft.maxPrice} onChange={typed('maxPrice')} placeholder="Any" /></div></div>
          <div className="field-row"><div className="field"><label htmlFor="f-beds">Bedrooms</label><select id="f-beds" value={urlVals.minBeds} onChange={chosen('minBeds')}><option value="">Any</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}+</option>)}</select></div>
            <div className="field"><label htmlFor="f-baths">Bathrooms</label><select id="f-baths" value={urlVals.minBaths} onChange={chosen('minBaths')}><option value="">Any</option>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}+</option>)}</select></div></div>
          <div className="field-row"><div className="field"><label htmlFor="f-mina">Min size (sq ft)</label><input id="f-mina" type="number" min="0" value={draft.minArea} onChange={typed('minArea')} placeholder="Any" /></div>
            <div className="field"><label htmlFor="f-maxa">Max size (sq ft)</label><input id="f-maxa" type="number" min="0" value={draft.maxArea} onChange={typed('maxArea')} placeholder="Any" /></div></div>
          <button type="button" className="link-quiet" onClick={clear} disabled={!active}>Clear filters</button>
        </form>

        <section className="results" aria-live="polite" aria-busy={!res || res.loading}>
          <div className="results__bar">
            <p className="muted">{res ? `${res.total} ${res.total === 1 ? 'property' : 'properties'}` : 'Loading…'}</p>
            <div className="field field--inline"><label htmlFor="f-sort">Sort by</label>
              <select id="f-sort" value={urlVals.sort || 'featured'} onChange={chosen('sort')}><option value="featured">Featured</option><option value="newest">Newest</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option></select></div>
          </div>

          {error ? <div className="empty"><h2 className="h3">We couldn’t load properties</h2><p>{error}</p><button className="btn btn--outline" onClick={() => setSp(new URLSearchParams(sp))}>Try again</button></div>
            : !res ? <div className="skeleton-grid"><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></div>
            : res.items.length === 0 ? <div className="empty"><h2 className="h3">No properties match your search</h2><p>Try widening your price range, removing a filter or searching a different location.</p>{active > 0 && <button className="btn btn--dark" onClick={clear}>Clear all filters</button>}</div>
            : <div className={`explore-grid ${res.loading ? 'is-loading' : ''}`}>{res.items.map((p, i) => <div key={p.id} className={`explore-grid__item explore-grid__item--${SIZES[i % 4]}`}><PropertyCard p={p} size={SIZES[i % 4]} priority={i < 2} /></div>)}</div>}

          {res && res.pages > 1 && (
            <nav className="pager" aria-label="Pagination">
              <button className="btn btn--outline btn--sm" disabled={page <= 1} onClick={() => goPage(page - 1)}>Previous</button>
              <span className="pager__pages">{Array.from({ length: res.pages }, (_, i) => i + 1).map((n) => <button key={n} className={`pager__n ${n === page ? 'is-on' : ''}`} aria-current={n === page ? 'page' : undefined} onClick={() => goPage(n)}>{n}</button>)}</span>
              <button className="btn btn--outline btn--sm" disabled={page >= res.pages} onClick={() => goPage(page + 1)}>Next</button>
            </nav>
          )}
          {res?.items.some((p) => p.isDemo) && <p className="demo-note">“Sample listing” entries are demonstration content and are not real or available properties.</p>}
        </section>
      </div>
    </>
  );
}
