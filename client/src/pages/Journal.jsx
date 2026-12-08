import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import { api, qs } from '../lib/api.js';
import { CATEGORY_LABEL, formatDate } from '../lib/format.js';

export function Journal() {
  const [sp, setSp] = useSearchParams();
  const category = sp.get('category') || '';
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const c = new AbortController(); setItems(null); setError('');
    api.get(`/api/articles${qs({ category })}`, c.signal).then((r) => setItems(r.items)).catch((e) => e.name !== 'AbortError' && setError(e.message));
    return () => c.abort();
  }, [category]);
  return (
    <>
      <Seo title="Journal" description="Guidance and inspiration on modern architecture, interior design, luxury living, neighbourhoods, buying a home and property investment." />
      <div className="page-head wrap"><p className="eyebrow">Journal</p><h1 className="h1">Ideas, guidance &amp; inspiration</h1></div>
      <div className="wrap">
        <div className="chips chips--row" role="group" aria-label="Filter by topic">
          <button className={`chip ${!category ? 'is-on' : ''}`} aria-pressed={!category} onClick={() => setSp({})}>All</button>
          {Object.entries(CATEGORY_LABEL).map(([k, l]) => <button key={k} className={`chip ${category === k ? 'is-on' : ''}`} aria-pressed={category === k} onClick={() => setSp({ category: k })}>{l}</button>)}
        </div>
        {error ? <p className="empty">{error}</p> : !items ? <div className="skeleton-grid"><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></div>
          : items.length === 0 ? <div className="empty"><h2 className="h3">Nothing here yet</h2><p>No articles in this topic have been published.</p></div>
          : <div className="stories stories--page">{items.map((a) => (
            <Link key={a.id} to={`/journal/${a.slug}`} className="story-card">
              <span className="story-card__media">{a.coverUrl && <img src={a.coverUrl} alt="" loading="lazy" width="1280" height="720" />}</span>
              <span className="eyebrow">{CATEGORY_LABEL[a.category]} · {formatDate(a.publishedAt)}</span>
              <span className="story-card__title">{a.title}</span><span className="story-card__ex">{a.excerpt}</span>
            </Link>))}</div>}
      </div>
    </>
  );
}

export function Article() {
  const { slug } = useParams();
  const [a, setA] = useState(null); const [state, setState] = useState('loading');
  useEffect(() => {
    const c = new AbortController(); setState('loading');
    api.get(`/api/articles/${slug}`, c.signal).then((r) => { setA(r.article); setState('ok'); }).catch((e) => e.name !== 'AbortError' && setState(e.status === 404 ? 'missing' : 'error'));
    return () => c.abort();
  }, [slug]);
  if (state === 'loading') return <div className="wrap detail-skel" aria-busy="true"><div className="skeleton skeleton--hero" /></div>;
  if (state !== 'ok') return <div className="wrap empty empty--page"><Seo title="Article not found" noindex /><h1 className="h2">We couldn’t find that article</h1><Link className="btn btn--dark" to="/journal">Back to the journal</Link></div>;
  const blocks = a.body.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <article>
      <Seo title={a.title} description={a.excerpt} image={a.coverUrl} type="article" />
      <header className="wrap article-head">
        <p className="eyebrow"><Link to={`/journal?category=${a.category}`}>{CATEGORY_LABEL[a.category]}</Link> · {formatDate(a.publishedAt)}</p>
        <h1 className="h1 h1--xl">{a.title}</h1>{a.excerpt && <p className="lede">{a.excerpt}</p>}
      </header>
      {a.coverUrl && <div className="wrap"><img className="article-cover" src={a.coverUrl} alt="" width="1280" height="720" /></div>}
      <div className="wrap prose prose--article">
        {blocks.map((b, i) => b.startsWith('## ') ? <h2 key={i} className="h3">{b.slice(3)}</h2> : <p key={i}>{b}</p>)}
        <p><Link to="/journal" className="link-arrow">More from the journal</Link></p>
      </div>
    </article>
  );
}
