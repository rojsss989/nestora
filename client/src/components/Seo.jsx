import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { site } from '../siteConfig.js';

function setMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute('content', content);
}

export default function Seo({ title, description, image, type = 'website', noindex = false }) {
  const { pathname } = useLocation();
  useEffect(() => {
    const full = title ? `${title} — Nestora` : 'NESTORA — Find Your Place in the Extraordinary';
    const origin = site.siteUrl || window.location.origin;
    const url = origin + pathname;
    const desc = description || 'Exceptional homes. Thoughtful spaces. A life beyond the ordinary.';
    const img = image ? (image.startsWith('http') ? image : origin + image) : origin + '/media/poster.jpg';
    document.title = full;
    setMeta('name', 'description', desc);
    setMeta('property', 'og:title', full); setMeta('property', 'og:description', desc);
    setMeta('property', 'og:type', type); setMeta('property', 'og:url', url); setMeta('property', 'og:image', img);
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'robots', noindex ? 'noindex,nofollow' : 'index,follow');
    let link = document.head.querySelector('link[rel="canonical"]');
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link); }
    link.href = url;
  }, [title, description, image, type, noindex, pathname]);
  return null;
}
