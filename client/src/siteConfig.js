// ──────────────────────────────────────────────────────────────────────────────
// SITE OWNER: replace the placeholders below with your real details.
// Anything still wrapped in [square brackets] is displayed as a visible placeholder
// and is NOT real contact information.
// ──────────────────────────────────────────────────────────────────────────────
export const site = {
  name: 'Nestora',
  email: '[your-email@your-domain]',
  phone: '[your phone number]',
  address: ['[Office name]', '[Street address]', '[City, Postcode]'],
  hours: '[Opening hours]',
  social: [
    // { label: 'Instagram', href: 'https://instagram.com/yourhandle' },
  ],
  // Used for canonical URLs / sharing. Leave empty to use the current origin.
  siteUrl: '',
};
export const isPlaceholder = (v) => typeof v === 'string' && v.startsWith('[') && v.endsWith(']');
