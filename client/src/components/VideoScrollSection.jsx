import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true }); // mobile URL-bar show/hide must not re-layout the pin

const FULL = '/media/walkthrough-scrub.mp4'; // all-intra H.264 (every frame is a keyframe) → instant seeks both directions
const LITE = '/media/walkthrough-scrub-lite.mp4'; // 960px version for phones / low-power devices
const POSTER = '/media/poster.jpg';

// Overlay windows are fractions of the real video timeline (8.04 s): living room → kitchen → bedroom → study → bathroom.
const CAPTIONS = [
  { text: 'Space to Breathe', sub: 'Volume, light and calm.', from: 0.11, to: 0.29 },
  { text: 'Designed for Living', sub: 'Every room flows into the next.', from: 0.37, to: 0.63 },
  { text: 'Every Detail Matters', sub: 'Considered right down to the last surface.', from: 0.72, to: 0.91 },
];
const CTA_FROM = 0.93;
const CHAPTERS = [
  { label: 'Living', at: 0.0 }, { label: 'Kitchen', at: 0.38 }, { label: 'Bedroom', at: 0.55 }, { label: 'Study', at: 0.74 }, { label: 'Bathroom', at: 0.88 },
];

const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const smooth = (x) => x * x * (3 - 2 * x);

function detect() {
  const mq = (q) => window.matchMedia?.(q).matches;
  const nav = navigator;
  const lowPower = nav.connection?.saveData === true || (nav.hardwareConcurrency || 8) <= 2 || (nav.deviceMemory || 8) <= 2;
  const lite = lowPower || mq('(pointer: coarse)') || window.innerWidth < 820;
  const canPlay = document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"') !== '';
  return { reduced: mq('(prefers-reduced-motion: reduce)'), lowPower, lite, canPlay };
}

export default function VideoScrollSection({ intro = null }) {
  const caps = useMemo(detect, []);
  const src = caps.lite ? LITE : FULL;

  const wrapRef = useRef(null);
  const videoRef = useRef(null);
  const capRefs = useRef([]);
  const ctaRef = useRef(null);
  const introRef = useRef(null);
  const barRef = useRef(null);
  const rangeRef = useRef(null);
  const hintRef = useRef(null);
  const chapRefs = useRef([]);
  const s = useRef({ target: 0, cur: 0, raf: 0, dur: 0 });

  const [status, setStatus] = useState(caps.canPlay ? 'loading' : 'error'); // loading | ready | error
  const [loaded, setLoaded] = useState(0);
  const [hover, setHover] = useState(false);

  /* ---- 1. Load the real footage (as a blob so seeking never depends on server range support) ---- */
  useEffect(() => {
    if (!caps.canPlay) return;
    const v = videoRef.current;
    const ctrl = new AbortController();
    let objectUrl = null;
    let cancelled = false;

    const onMeta = () => { if (Number.isFinite(v.duration) && v.duration > 0) s.current.dur = v.duration; };
    const onReady = () => { onMeta(); if (s.current.dur > 0 && !cancelled) setStatus('ready'); };
    const onErr = () => !cancelled && setStatus('error');
    v.addEventListener('loadedmetadata', onMeta);
    v.addEventListener('loadeddata', onReady);
    v.addEventListener('error', onErr);

    (async () => {
      try {
        const res = await fetch(src, { signal: ctrl.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const total = Number(res.headers.get('content-length')) || 0;
        const reader = res.body?.getReader();
        if (!reader) { const b = await res.blob(); objectUrl = URL.createObjectURL(b); }
        else {
          const chunks = []; let got = 0;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value); got += value.length;
            if (total) setLoaded(got / total);
          }
          objectUrl = URL.createObjectURL(new Blob(chunks, { type: 'video/mp4' }));
        }
        if (cancelled) return;
        v.src = objectUrl; v.load();
      } catch (e) {
        if (e.name === 'AbortError' || cancelled) return;
        v.src = src; v.load(); // fall back to letting the browser stream it
      }
    })();

    return () => {
      cancelled = true; ctrl.abort();
      v.removeEventListener('loadedmetadata', onMeta); v.removeEventListener('loadeddata', onReady); v.removeEventListener('error', onErr);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src, caps.canPlay]);

  /* ---- 2. Paint overlays from progress (direct DOM writes: no React renders while scrolling) ---- */
  const paint = useCallback((p) => {
    if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
    if (rangeRef.current && document.activeElement !== rangeRef.current) rangeRef.current.value = String(Math.round(p * 1000));
    CAPTIONS.forEach((c, i) => {
      const el = capRefs.current[i]; if (!el) return;
      const x = (p - c.from) / (c.to - c.from);
      const o = x <= 0 || x >= 1 ? 0 : smooth(clamp(Math.min(x / 0.25, (1 - x) / 0.25)));
      el.style.opacity = o.toFixed(3);
      el.style.transform = `translate3d(0, ${((1 - o) * 16).toFixed(1)}px, 0)`;
    });
    const cta = ctaRef.current;
    if (cta) {
      const o = smooth(clamp((p - CTA_FROM) / 0.05));
      cta.style.opacity = o.toFixed(3);
      cta.style.transform = `translate3d(0, ${((1 - o) * 18).toFixed(1)}px, 0)`;
      cta.style.visibility = o > 0.02 ? 'visible' : 'hidden'; // out of the tab order until shown
    }
    if (introRef.current) {
      const o = 1 - smooth(clamp(p / 0.07));
      introRef.current.style.opacity = o.toFixed(3);
      introRef.current.style.transform = `translate3d(0, ${(-(1 - o) * 30).toFixed(1)}px, 0)`;
      introRef.current.style.visibility = o > 0.02 ? 'visible' : 'hidden';
    }
    if (hintRef.current) hintRef.current.style.opacity = p > 0.015 ? '0' : '1';
    let active = 0; CHAPTERS.forEach((c, i) => { if (p >= c.at - 0.001) active = i; });
    chapRefs.current.forEach((b, i) => b && b.classList.toggle('is-active', i === active));
  }, []);

  /* ---- 3. Smoothed seek loop. Runs only while the picture is catching up to the scroll position ---- */
  const tick = useCallback(() => {
    const st = s.current; const v = videoRef.current;
    if (!v || !st.dur) { st.raf = 0; return; }
    const k = caps.lowPower ? 0.32 : 0.16;
    st.cur += (st.target - st.cur) * k;
    if (Math.abs(st.target - st.cur) < 0.0005) st.cur = st.target;
    const want = Math.min(st.cur * st.dur, st.dur - 0.001);
    if (!v.seeking && Math.abs(v.currentTime - want) > 1 / 60) v.currentTime = want;
    paint(st.cur);
    st.raf = st.cur !== st.target ? requestAnimationFrame(tick) : 0;
  }, [caps.lowPower, paint]);

  const kick = useCallback(() => { if (!s.current.raf) s.current.raf = requestAnimationFrame(tick); }, [tick]);

  /* ---- 4. Enable scrubbing only once metadata + first frame exist ---- */
  useEffect(() => {
    if (status !== 'ready' || caps.reduced) return;
    const v = videoRef.current; const st = s.current;
    v.pause();
    const onSeeked = () => { // land exactly on the final target frame once the last seek completes
      const want = Math.min(st.cur * st.dur, st.dur - 0.001);
      if (!st.raf && Math.abs(v.currentTime - want) > 1 / 60) v.currentTime = want;
    };
    v.addEventListener('seeked', onSeeked);
    const trigger = ScrollTrigger.create({
      trigger: wrapRef.current, start: 'top top', end: 'bottom bottom', invalidateOnRefresh: true,
      onUpdate: (self) => { st.target = self.progress; kick(); },
      onRefresh: (self) => { st.target = self.progress; st.cur = self.progress; v.currentTime = Math.min(self.progress * st.dur, st.dur - 0.001); paint(self.progress); },
    });
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener('load', refresh);
    return () => {
      trigger.kill(); v.removeEventListener('seeked', onSeeked); window.removeEventListener('load', refresh);
      cancelAnimationFrame(st.raf); st.raf = 0;
    };
  }, [status, caps.reduced, kick, paint]);

  const goTo = (p) => {
    const w = wrapRef.current; if (!w) return;
    const top = w.getBoundingClientRect().top + window.scrollY + p * (w.offsetHeight - window.innerHeight);
    window.scrollTo({ top, behavior: caps.reduced ? 'auto' : 'smooth' });
  };

  const common = (
    <>
      <video ref={videoRef} className="vs__video" muted playsInline preload="auto" poster={POSTER} disablePictureInPicture
        {...(caps.reduced ? { controls: true } : { tabIndex: -1 })} aria-label="Interior walkthrough of a luxury home" />
    </>
  );

  /* ---- Reduced motion: a normal, user-controlled video. Nothing is pinned or scrubbed. ---- */
  if (caps.reduced) {
    return (
      <section id="experience" className="vs vs--static" aria-labelledby="vs-title">
        {intro && <div className="wrap vs__static-intro">{intro}</div>}
        <div className="vs__stage vs__stage--static">
          {common}
          <div className="vs__vignette" />
        </div>
        <div className="wrap vs__static-copy">
          <p className="eyebrow">The Nestora Experience</p>
          <h2 id="vs-title" className="h2">Step inside.</h2>
          <p>Press play to walk through the home. Chapters: {CAPTIONS.map((c) => c.text).join(' · ')}.</p>
          <Link to="/properties" className="btn btn--bronze">Make This Space Yours</Link>
        </div>
      </section>
    );
  }

  /* ---- Error: show the real first frame + honest message; never pin, never trap scrolling ---- */
  if (status === 'error') {
    return (
      <section id="experience" className="vs vs--static" aria-labelledby="vs-title">
        {intro && <div className="wrap vs__static-intro">{intro}</div>}
        <div className="vs__stage vs__stage--static"><img className="vs__video" src={POSTER} alt="Interior of a luxury home" /><div className="vs__vignette" /></div>
        <div className="wrap vs__static-copy">
          <p className="eyebrow">The Nestora Experience</p>
          <h2 id="vs-title" className="h2">Step inside.</h2>
          <p role="status">The interactive walkthrough cannot play in this browser or connection. You can still explore every home in our collection.</p>
          <Link to="/properties" className="btn btn--bronze">Make This Space Yours</Link>
        </div>
      </section>
    );
  }

  return (
    <section id="experience" ref={wrapRef} className={`vs ${caps.lite ? 'vs--lite' : ''}`} aria-labelledby="vs-title"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)} onPointerLeave={() => setHover(false)}>
      <div className={`vs__stage ${hover ? 'is-hover' : ''}`}>
        {common}
        <div className="vs__vignette" aria-hidden="true" />
        <h2 id="vs-title" className="sr-only">The Nestora Experience: an interactive walkthrough. Scroll to move through the home, or use the slider.</h2>
        <p className="vs__label eyebrow eyebrow--light" aria-hidden="true"><span>The Nestora Experience</span></p>

        {intro && <div ref={introRef} className="vs__intro"><div className="wrap">{intro}</div></div>}

        {CAPTIONS.map((c, i) => (
          <div key={c.text} ref={(el) => (capRefs.current[i] = el)} className={`vs__cap vs__cap--${i % 2 ? 'r' : 'l'}`} style={{ opacity: 0 }} aria-hidden="true">
            <p className="vs__cap-title">{c.text}</p><p className="vs__cap-sub">{c.sub}</p>
          </div>
        ))}

        <div ref={ctaRef} className="vs__cta" style={{ opacity: 0, visibility: 'hidden' }}>
          <p className="vs__cap-title">Make This Space Yours.</p>
          <Link to="/properties" className="btn btn--bronze">Explore Properties</Link>
        </div>

        {status === 'loading' && (
          <div className="vs__loading" role="status" aria-live="polite">
            <span className="vs__spinner" aria-hidden="true" />
            <span>Preparing the walkthrough{loaded > 0 ? ` ${Math.round(loaded * 100)}%` : '…'}</span>
          </div>
        )}

        {status === 'ready' && (
          <div className="vs__ui">
            <p ref={hintRef} className="vs__hint" aria-hidden="true"><span className="vs__mouse" /> {caps.lite ? 'Scroll to explore' : 'Scroll to walk through'}</p>
            <ol className="vs__chapters" aria-label="Jump to a room">
              {CHAPTERS.map((c, i) => (
                <li key={c.label}><button type="button" ref={(el) => (chapRefs.current[i] = el)} onClick={() => goTo(c.at)}>{c.label}</button></li>
              ))}
            </ol>
            <div className="vs__bar" aria-hidden="true"><span ref={barRef} /></div>
            <label className="sr-only" htmlFor="vs-range">Walkthrough position</label>
            <input id="vs-range" ref={rangeRef} className="vs__range" type="range" min="0" max="1000" defaultValue="0" onChange={(e) => goTo(Number(e.target.value) / 1000)} />
          </div>
        )}
      </div>
    </section>
  );
}
