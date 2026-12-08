import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import EnquiryForm from '../components/EnquiryForm.jsx';
import FavouriteButton from '../components/FavouriteButton.jsx';
import { api } from '../lib/api.js';
import { formatArea, formatPrice, locationLine, typeLabel } from '../lib/format.js';

function Lightbox({ images, index, onClose, onIndex }) {
  const ref = useRef(null);
  const prev = useCallback(() => onIndex((index - 1 + images.length) % images.length), [index, images.length, onIndex]);
  const next = useCallback(() => onIndex((index + 1) % images.length), [index, images.length, onIndex]);
  useEffect(() => {
    const opener = document.activeElement; ref.current?.focus();
    const key = (e) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowLeft') prev(); if (e.key === 'ArrowRight') next(); };
    document.addEventListener('keydown', key); document.body.classList.add('no-scroll');
    return () => { document.removeEventListener('keydown', key); document.body.classList.remove('no-scroll'); opener?.focus?.(); };
  }, [onClose, prev, next]);
  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label="Image gallery" ref={ref} tabIndex={-1} onClick={onClose}>
      <button className="lightbox__close" onClick={onClose} aria-label="Close gallery">×</button>
      {images.length > 1 && <button className="lightbox__nav lightbox__nav--l" onClick={(e) => { e.stopPropagation(); prev(); }} aria-label="Previous image">‹</button>}
      <img src={images[index].url} alt={images[index].alt || ''} onClick={(e) => e.stopPropagation()} />
      {images.length > 1 && <button className="lightbox__nav lightbox__nav--r" onClick={(e) => { e.stopPropagation(); next(); }} aria-label="Next image">›</button>}
      <p className="lightbox__count">{index + 1} / {images.length}</p>
    </div>
  );
}

const isFileVideo = (u) => /\.(mp4|webm|mov)(\?|$)/i.test(u || '');

export default function PropertyDetail() {
  const { slug } = useParams();
  const { hash } = useLocation();
  const [p, setP] = useState(null);
  const [state, setState] = useState('loading');
  const [idx, setIdx] = useState(0);
  const [box, setBox] = useState(false);

  useEffect(() => {
    const c = new AbortController(); setState('loading'); setIdx(0);
    api.get(`/api/properties/${slug}`, c.signal).then((r) => { setP(r.property); setState('ok'); }).catch((e) => { if (e.name !== 'AbortError') setState(e.status === 404 ? 'missing' : 'error'); });
    return () => c.abort();
  }, [slug]);
  useEffect(() => { if (state === 'ok' && hash === '#enquire') setTimeout(() => document.getElementById('enquire')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120); }, [state, hash]);

  if (state === 'loading') return <div className="wrap detail-skel" aria-busy="true"><div className="skeleton skeleton--hero" /></div>;
  if (state !== 'ok') return (
    <div className="wrap empty empty--page"><Seo title="Property unavailable" noindex /><h1 className="h2">{state === 'missing' ? 'This property is no longer available' : 'We couldn’t load this property'}</h1>
      <p>{state === 'missing' ? 'It may have been withdrawn or the link may be incorrect.' : 'Please try again in a moment.'}</p><Link className="btn btn--dark" to="/properties">Back to all properties</Link></div>
  );

  const imgs = p.images.length ? p.images : [];
  const loc = locationLine(p);
  const paras = (p.description || '').split(/\n{2,}/).filter(Boolean);
  return (
    <article>
      <Seo title={`${p.name}, ${p.city}`} description={p.summary || `${typeLabel(p.type)} in ${loc}. ${p.bedrooms} bedrooms, ${p.bathrooms} bathrooms, ${formatArea(p.areaSqft)}.`} image={imgs[0]?.url} noindex={p.isDemo} />
      {p.isDemo && <div className="demo-banner" role="note"><div className="wrap">Sample listing — demonstration content only. This is not a real or verified property and is not available to buy.</div></div>}

      <div className="wrap detail-head">
        <nav aria-label="Breadcrumb" className="crumbs"><Link to="/properties">Properties</Link><span aria-hidden="true"> / </span><span>{p.name}</span></nav>
        <div className="detail-head__row">
          <div><p className="eyebrow">{typeLabel(p.type)} · {loc}</p><h1 className="h1">{p.name}</h1></div>
          <div className="detail-head__price"><p className="price">{formatPrice(p.price, p.currency)}</p><FavouriteButton propertyId={p.id} label /></div>
        </div>
      </div>

      <div className="wrap gallery" aria-label="Property images">
        {imgs.length > 0 && (
          <>
            <button className="gallery__main" onClick={() => setBox(true)} aria-label="Open image gallery"><img src={imgs[idx].url} alt={imgs[idx].alt || p.name} width="1280" height="720" fetchpriority="high" /></button>
            {imgs.length > 1 && <ul className="gallery__thumbs">{imgs.map((im, i) => <li key={im.id}><button className={i === idx ? 'is-on' : ''} onClick={() => setIdx(i)} aria-label={`Show image ${i + 1}`} aria-current={i === idx}><img src={im.url} alt="" loading="lazy" width="320" height="180" /></button></li>)}</ul>}
          </>
        )}
      </div>
      {box && <Lightbox images={imgs} index={idx} onIndex={setIdx} onClose={() => setBox(false)} />}

      <div className="wrap detail">
        <div className="detail__main">
          <ul className="specs" aria-label="Key facts">
            <li><span>{p.bedrooms}</span>Bedrooms</li><li><span>{p.bathrooms}</span>Bathrooms</li><li><span>{Number(p.areaSqft).toLocaleString()}</span>Sq ft</li><li><span>{typeLabel(p.type)}</span>Type</li>
          </ul>
          {p.summary && <p className="lede">{p.summary}</p>}
          {paras.map((t, i) => <p key={i}>{t}</p>)}

          {p.highlights.length > 0 && <section><h2 className="h3">Highlights</h2><ul className="ticks">{p.highlights.map((h) => <li key={h}>{h}</li>)}</ul></section>}
          {p.amenities.length > 0 && <section><h2 className="h3">Amenities</h2><ul className="amen">{p.amenities.map((a) => <li key={a}>{a}</li>)}</ul></section>}

          {p.videoUrl && <section><h2 className="h3">Video tour</h2>
            {isFileVideo(p.videoUrl) ? <video className="detail__video" controls preload="metadata" src={p.videoUrl} /> : <p><a className="link-arrow" href={p.videoUrl} target="_blank" rel="noopener noreferrer">Watch the video tour</a></p>}</section>}

          <section><h2 className="h3">Location</h2>
            <p>{loc}</p>
            <p><a className="link-arrow" href={`https://www.openstreetmap.org/search?query=${encodeURIComponent([p.locality, p.city, p.country].filter(Boolean).join(' '))}`} target="_blank" rel="noopener noreferrer">View area on a map<span className="sr-only"> (opens in a new tab)</span></a></p></section>
        </div>

        <aside className="detail__aside" id="enquire" aria-labelledby="enq-title">
          <div className="enq-card">
            <p className="eyebrow">Enquire Now</p>
            <h2 id="enq-title" className="h3">Arrange a viewing or ask a question</h2>
            <EnquiryForm propertyId={p.id} propertyName={p.name} />
          </div>
        </aside>
      </div>
    </article>
  );
}
