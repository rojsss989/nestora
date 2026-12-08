export function formatPrice(price, currency = 'USD') {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 0 }).format(price);
  } catch {
    return `${currency} ${Number(price).toLocaleString()}`;
  }
}
export const formatArea = (n) => `${Number(n).toLocaleString()} sq ft`;
export const typeLabel = (t) => ({ apartment: 'Apartment', villa: 'Villa', penthouse: 'Penthouse', townhouse: 'Townhouse', other: 'Residence' }[t] || t);
export const locationLine = (p) => [p.locality, p.city, p.country].filter(Boolean).join(', ');
export const formatDate = (d, opts) => new Date(d).toLocaleDateString('en-GB', opts || { day: 'numeric', month: 'short', year: 'numeric' });
export const formatDateTime = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const STATUS_LABEL = { new: 'New', contacted: 'Contacted', in_progress: 'In progress', closed: 'Closed' };
export const CATEGORY_LABEL = { architecture: 'Modern architecture', interiors: 'Interior design', 'luxury-living': 'Luxury living', neighbourhoods: 'Neighbourhood guides', 'buying-guide': 'Home-buying guidance', investment: 'Property investment' };
