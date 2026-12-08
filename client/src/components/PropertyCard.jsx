import { Link } from 'react-router-dom';
import FavouriteButton from './FavouriteButton.jsx';
import { formatArea, formatPrice, locationLine, typeLabel } from '../lib/format.js';

// size: 'lg' | 'tall' | 'md' — drives the asymmetric editorial grid.
export default function PropertyCard({ p, size = 'md', priority = false }) {
  const to = `/properties/${p.slug}`;
  return (
    <article className={`pcard pcard--${size}`}>
      <Link to={to} className="pcard__media" aria-label={`View ${p.name}`}>
        {p.coverUrl ? <img src={p.coverUrl} alt="" loading={priority ? 'eager' : 'lazy'} decoding="async" width="1280" height="720" /> : <span className="pcard__noimg">No image</span>}
        {p.isDemo && <span className="tag tag--demo">Sample listing</span>}
        {p.featured && !p.isDemo && <span className="tag">Featured</span>}
      </Link>
      <FavouriteButton propertyId={p.id} className="pcard__fav" />
      <div className="pcard__body">
        <p className="eyebrow">{typeLabel(p.type)} · {locationLine(p)}</p>
        <h3 className="pcard__title"><Link to={to}>{p.name}</Link></h3>
        <p className="pcard__price">{formatPrice(p.price, p.currency)}</p>
        <p className="pcard__specs">{p.bedrooms} bed <i aria-hidden="true">·</i> {p.bathrooms} bath <i aria-hidden="true">·</i> {formatArea(p.areaSqft)}</p>
        <div className="pcard__actions">
          <Link to={to} className="link-arrow">View Property</Link>
          <Link to={`${to}#enquire`} className="link-quiet">Enquire Now</Link>
        </div>
      </div>
    </article>
  );
}
