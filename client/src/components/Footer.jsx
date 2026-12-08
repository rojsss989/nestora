import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';
import { site, isPlaceholder } from '../siteConfig.js';

const Ph = ({ v }) => <span className={isPlaceholder(v) ? 'placeholder' : ''}>{v}</span>;

export default function Footer() {
  return (
    <footer className="ftr">
      <div className="wrap ftr__grid">
        <div className="ftr__brand">
          <Logo />
          <p>Exceptional homes. Thoughtful spaces. A life beyond the ordinary.</p>
        </div>
        <nav aria-label="Explore">
          <h2 className="eyebrow">Explore</h2>
          <ul>
            <li><Link to="/properties">Properties</Link></li>
            <li><Link to="/#experience">The Nestora Experience</Link></li>
            <li><Link to="/journal">Journal</Link></li>
            <li><Link to="/about">About Nestora</Link></li>
          </ul>
        </nav>
        <nav aria-label="Account and help">
          <h2 className="eyebrow">Your account</h2>
          <ul>
            <li><Link to="/account">Saved properties</Link></li>
            <li><Link to="/account?tab=enquiries">Your enquiries</Link></li>
            <li><Link to="/contact">Contact &amp; FAQ</Link></li>
          </ul>
        </nav>
        <address className="ftr__contact">
          <h2 className="eyebrow">Get in touch</h2>
          <p><Ph v={site.email} /></p>
          <p><Ph v={site.phone} /></p>
          <p>{site.address.map((l, i) => <span key={i} className="block"><Ph v={l} /></span>)}</p>
          {site.social.length > 0 && <p className="ftr__social">{site.social.map((s) => <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer">{s.label}</a>)}</p>}
        </address>
      </div>
      <div className="wrap ftr__bar">
        <small>© {new Date().getFullYear()} Nestora. All rights reserved.</small>
        <small><Link to="/privacy">Privacy policy</Link><span aria-hidden="true"> · </span><Link to="/terms">Terms</Link></small>
      </div>
    </footer>
  );
}
