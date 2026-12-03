export const SITE_NAME = 'India Disaster Alerts API';
export const DEFAULT_SITE_URL = 'https://india-disaster-alerts-api.vercel.app';
export const DISPLAY_UPDATED = '03 Dec 2026';
export const DISCLAIMER =
  'Mirror of NDMA SACHET alerts for developers. Not an official warning channel; follow the linked source and local authorities.';

export const SEVERITY_SCALE = [
  { name: 'Extreme', color: '#7F1D1D', desc: 'Extraordinary threat to life or property' },
  { name: 'Severe', color: '#B91C1C', desc: 'Significant threat to life or property' },
  { name: 'Moderate', color: '#9A5B00', desc: 'Possible threat to life or property' },
  { name: 'Minor', color: '#1E40AF', desc: 'Minimal to no known threat' },
  { name: 'Unknown', color: '#475569', desc: 'Severity not specified in CAP payload' },
];
