import { useAuth } from '../context/AuthContext.jsx';

export default function FavouriteButton({ propertyId, label = false, className = '' }) {
  const { saved, toggleSave } = useAuth();
  const on = saved.has(propertyId);
  return (
    <button type="button" className={`fav ${on ? 'is-on' : ''} ${className}`} aria-pressed={on} aria-label={on ? 'Remove from favourites' : 'Save to favourites'} onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleSave(propertyId); }}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.8c0 5.5-7.5 10.1-7.5 10.1z" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /></svg>
      {label && <span>{on ? 'Saved' : 'Save to Favourites'}</span>}
    </button>
  );
}
