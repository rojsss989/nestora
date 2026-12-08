import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import Logo from './Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const NAV = [
  ['/properties', 'Properties'],
  ['/about', 'About'],
  ['/journal', 'Journal'],
  ['/contact', 'Contact'],
];

export default function Header() {
  const { pathname } = useLocation();
  const { user, saved } = useAuth();
  const isHome = pathname === '/';
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.classList.toggle('no-scroll', open);
    return () => document.body.classList.remove('no-scroll');
  }, [open]);

  const solid = !isHome || scrolled || open;
  return (
    <header className={`hdr ${solid ? 'hdr--solid' : 'hdr--clear'} ${open ? 'is-open' : ''}`}>
      <div className="hdr__inner">
        <Link to="/" className="hdr__logo" aria-label="Nestora home"><Logo /></Link>
        <button className="hdr__toggle" aria-expanded={open} aria-controls="primary-nav" onClick={() => setOpen((o) => !o)}>
          <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span><span className="hdr__bars" aria-hidden="true" />
        </button>
        <nav id="primary-nav" className="hdr__nav" aria-label="Primary">
          {NAV.map(([to, label]) => <NavLink key={to} to={to} className={({ isActive }) => `hdr__link ${isActive ? 'is-active' : ''}`}>{label}</NavLink>)}
          <span className="hdr__sep" aria-hidden="true" />
          {user ? (
            <NavLink to="/account" className={({ isActive }) => `hdr__link ${isActive ? 'is-active' : ''}`}>Account{saved.size > 0 && <span className="hdr__count" aria-label={`${saved.size} saved`}>{saved.size}</span>}</NavLink>
          ) : (
            <NavLink to="/login" className="hdr__link">Sign in</NavLink>
          )}
          <Link to="/properties" className="btn btn--sm btn--bronze hdr__cta">Explore</Link>
        </nav>
      </div>
    </header>
  );
}
