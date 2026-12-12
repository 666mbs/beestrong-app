// BeeStrong brand: near-black surfaces with honey-yellow accent (from the Infinity Bee prototype).
export const colors = {
  bg: '#101210',
  surface: '#191c19',
  surfaceRaised: '#222622',
  border: '#2b302b',
  text: '#f6f7f3',
  textMuted: '#a3aca4',
  accent: '#f4cb45',
  accentText: '#101210',
  danger: '#ff7a6b',
  success: '#7fd49a',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 18, pill: 999 } as const;
export const font = { sm: 13, md: 15, lg: 17, xl: 22, xxl: 28 } as const;

// Version of the legal documents a user accepts during onboarding.
// Bump this when Terms/Privacy/Consent change so users re-accept.
export const TERMS_VERSION = '2026-12-10';

export const LEGAL_URLS = {
  privacy: 'https://beestrong.pro/privacy',
  terms: 'https://beestrong.pro/terms',
  deleteAccount: 'https://beestrong.pro/delete-account',
} as const;

export const SUPPORT_EMAIL = 'luna@beestrong.pro';
