import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Seo from '../components/Seo.jsx';
import Reveal from '../components/Reveal.jsx';
import VideoScrollSection from '../components/VideoScrollSection.jsx';
import PropertyCard from '../components/PropertyCard.jsx';
import { api } from '../lib/api.js';
import { CATEGORY_LABEL, formatDate } from '../lib/format.js';

gsap.registerPlugin(ScrollTrigger);

const Intro = (
  <div className="hero__content-inner">
    <h1 id="hero-title" className="hero__title">
      <span className="hero__line"><span>Find Your Place</span></span>
      <span className="hero__line"><span>in the <em>Extraordinary.</em></span></span>
    </h1>
    <p className="hero__sub">Exceptional homes. Thoughtful spaces. A life beyond the ordinary.</p>
    <div className="hero__actions">
      <Link to="/properties" className="btn btn--bronze">Explore Properties</Link>
      <Link to="/about" className="btn btn--ghost-light">Discover Nestora</Link>
    </div>
  </div>
);

const SIZES = ['lg', 'tall', 'tall', 'lg'];

export default function Home() {
  useEffect(() => { // entrance animation for the headline that sits on top of the video
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.set('.hero__line > span', { yPercent: 110 });
      gsap.timeline({ defaults: { ease: 'power3.out' }, delay: 0.2 })
        .to('.hero__line > span', { yPercent: 0, duration: 1.2, stagger: 0.14 }, 0)
        .fromTo('.hero__sub', { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 1 }, 0.7)
        .fromTo('.hero__actions > *', { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, stagger: 0.12 }, 0.9);
    });
    return () => ctx.revert();
  }, []);

  const [featured, setFeatured] = useState(null);
  const [articles, setArticles] = useState([]);

  useEffect(() => {
    const c = new AbortController();
    (async () => {
      try {
        let r = await api.get('/api/properties?featured=1&limit=4&sort=featured', c.signal);
        if (r.items.length < 2) r = await api.get('/api/properties?limit=4&sort=newest', c.signal);
        setFeatured(r.items);
      } catch (e) { if (e.name !== 'AbortError') setFeatured([]); }
      try { setArticles((await api.get('/api/articles', c.signal)).items.slice(0, 3)); } catch { /* optional */ }
    })();
    return () => c.abort();
  }, []);

  useEffect(() => { // honour /#experience links from other pages
    if (window.location.hash) setTimeout(() => document.querySelector(window.location.hash)?.scrollIntoView(), 80);
  }, []);

  return (
    <>
      <Seo description="Nestora presents exceptional homes and thoughtfully designed spaces. Step inside through an interactive walkthrough, then explore the collection." />
      <VideoScrollSection intro={Intro} />

      <section className="statement wrap">
        <Reveal as="p" className="statement__text">We believe a home should be felt before it is understood — in the way light settles, in the quiet between rooms, in the detail you notice on the hundredth day.</Reveal>
      </section>

      <section className="section wrap" aria-labelledby="featured-title">
        <Reveal className="section__head">
          <p className="eyebrow">The Collection</p>
          <h2 id="featured-title" className="h2">Homes worth the walk.</h2>
          <Link to="/properties" className="link-arrow">View all properties</Link>
        </Reveal>
        {featured === null ? <div className="skeleton-row" aria-busy="true"><div className="skeleton" /><div className="skeleton" /></div>
          : featured.length === 0 ? <p className="empty">New residences are being prepared. Please check back soon.</p>
          : <div className="editorial">{featured.map((p, i) => <Reveal key={p.id} delay={(i % 2) * 120} className={`editorial__item editorial__item--${SIZES[i % 4]}`}><PropertyCard p={p} size={SIZES[i % 4]} priority={i < 2} /></Reveal>)}</div>}
        {featured?.some((p) => p.isDemo) && <p className="demo-note">Properties marked “Sample listing” are demonstration content for development and are not real or available homes.</p>}
      </section>

      <section className="story" aria-labelledby="story-title">
        <div className="wrap story__grid">
          <Reveal className="story__imgs" aria-hidden="true">
            <img className="story__img story__img--a" src="/demo/living-2.jpg" alt="" loading="lazy" width="1280" height="720" />
            <img className="story__img story__img--b" src="/demo/bath-2.jpg" alt="" loading="lazy" width="1280" height="720" />
          </Reveal>
          <Reveal className="story__copy" delay={120}>
            <p className="eyebrow">About Nestora</p>
            <h2 id="story-title" className="h2">More Than a Property.<br />A Place to Belong.</h2>
            <p>We curate homes with architectural intent and present them honestly — real imagery, clear information and a person to talk to when you are ready.</p>
            <Link to="/about" className="link-arrow">Our story</Link>
          </Reveal>
        </div>
      </section>

      <section className="section wrap" aria-labelledby="insp-title">
        <Reveal className="section__head">
          <p className="eyebrow">Journal</p>
          <h2 id="insp-title" className="h2">Ideas, guidance &amp; inspiration.</h2>
          <Link to="/journal" className="link-arrow">Read the journal</Link>
        </Reveal>
        <ul className="cats">
          {Object.entries(CATEGORY_LABEL).map(([k, label], i) => (
            <li key={k}><Link to={`/journal?category=${k}`}><span className="cats__n">0{i + 1}</span><span className="cats__t">{label}</span><span className="cats__a" aria-hidden="true">→</span></Link></li>
          ))}
        </ul>
        {articles.length > 0 && (
          <div className="stories">
            {articles.map((a, i) => (
              <Reveal key={a.id} delay={i * 100}>
                <Link to={`/journal/${a.slug}`} className="story-card">
                  <span className="story-card__media">{a.coverUrl && <img src={a.coverUrl} alt="" loading="lazy" width="1280" height="720" />}</span>
                  <span className="eyebrow">{CATEGORY_LABEL[a.category]} · {formatDate(a.publishedAt)}</span>
                  <span className="story-card__title">{a.title}</span>
                  <span className="story-card__ex">{a.excerpt}</span>
                </Link>
              </Reveal>
            ))}
          </div>
        )}
      </section>

      <section className="cta-band">
        <Reveal className="wrap cta-band__in">
          <h2 className="h2 h2--light">Begin with a conversation.</h2>
          <p>Tell us what you are looking for and we will take it from there.</p>
          <div className="row-gap"><Link to="/properties" className="btn btn--bronze">Explore Properties</Link><Link to="/contact" className="btn btn--ghost-light">Contact us</Link></div>
        </Reveal>
      </section>
    </>
  );
}
