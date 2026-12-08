export default function Logo({ className = '' }) {
  return (
    <span className={`logo ${className}`} aria-label="Nestora">
      <svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true" focusable="false"><path d="M7 25V7l18 18V7" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
      <span className="logo__word">NESTORA</span>
    </span>
  );
}
