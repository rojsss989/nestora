import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Seo from '../components/Seo.jsx';
import Reveal from '../components/Reveal.jsx';
import { api } from '../lib/api.js';

gsap.registerPlugin(ScrollTrigger);

const PILLARS = [
  ['Exceptional homes', 'We favour homes with a clear architectural idea — proportion, light and materials that reward living in them every day.'],
  ['Thoughtful architecture', 'Design should feel inevitable. We look for plans that flow, rooms that work hard and details that stay quiet.'],
  ['Transparent discovery', 'Real imagery, plain-spoken descriptions and clear information, so you can judge a home before you ever visit.'],
  ['Personal service', 'Behind every enquiry is a person. We respond individually, in the way you prefer to be contacted.'],
];

export default function About() {
  const root = useRef(null);
  const [stats, setStats] = useState(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.utils.toArray('.parallax').forEach((el) => gsap.fromTo(el, { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
    }, root);
    return () => ctx.revert();
  }, []);

  // Statistics are shown ONLY if they are backed by real (non-sample) listings in the database.
  useEffect(() => {
    api.get('/api/properties?limit=24').then((r) => {
      const real = r.items.filter((p) => !p.isDemo);
      if (real.length) setStats({ homes: real.length, cities: new Set(real.map((p) => p.city)).size });
    }).catch(() => {});
  }, []);

  return (
    <div ref={root}>
      <Seo title="About Nestora" description="Nestora is a design-led approach to finding a home: exceptional properties, thoughtful architecture, transparent discovery and personal service." />
      <section className="about-hero wrap">
        <p className="eyebrow">About Nestora</p>
        <h1 className="h1 h1--xl">More Than a Property.<br /><em>A Place to Belong.</em></h1>
      </section>

      <section className="about-img"><div className="about-img__frame"><img className="parallax" src="/demo/living-1.jpg" alt="A calm, softly lit living room with a low table and sheer curtains" loading="eager" width="1280" height="720" /></div></section>

      <section className="section wrap about-cols">
        <Reveal><p className="eyebrow">Philosophy</p><h2 className="h2">Homes should be felt before they are understood.</h2></Reveal>
        <Reveal delay={120} className="prose">
          <p>Nestora exists for people who see a home as more than an address. We believe the spaces we live in shape how we think, rest and spend our time — and that the best of them are designed with intent, down to how a room catches the light in the evening.</p>
          <p>So we begin with the architecture. We look for proportion, material honesty and plans that flow naturally, and we present each home in a way that lets you judge it properly: genuine imagery, clear facts and an honest description.</p>
          <p>When you are ready to take the next step, there is a person on the other end of the enquiry — not a form that disappears.</p>
        </Reveal>
      </section>

      <section className="pillars wrap" aria-label="What we stand for">
        {PILLARS.map(([t, d], i) => <Reveal key={t} delay={i * 80} as="article" className="pillar"><span className="pillar__n">0{i + 1}</span><h3 className="h4">{t}</h3><p>{d}</p></Reveal>)}
      </section>

      {stats && (
        <section className="wrap facts" aria-label="Nestora in numbers">
          <div><span>{stats.homes}</span>Homes currently listed</div><div><span>{stats.cities}</span>{stats.cities === 1 ? 'City' : 'Cities'}</div>
        </section>
      )}

      <section className="cta-band"><Reveal className="wrap cta-band__in">
        <h2 className="h2 h2--light">See the collection.</h2>
        <div className="row-gap"><Link to="/properties" className="btn btn--bronze">Explore Properties</Link><Link to="/contact" className="btn btn--ghost-light">Contact us</Link></div>
      </Reveal></section>
    </div>
  );
}
