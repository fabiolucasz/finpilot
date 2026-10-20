// src/constants/design.ts
export const colors = {
  primary: '#0066FF', // vibrant blue
  secondary: '#FF6B6B', // coral accent
  background: '#F5F7FA', // light neutral
  surface: '#FFFFFF', // card surface
  textPrimary: '#111111', // dark text
  textSecondary: '#555555', // muted text
  success: '#28A745',
  warning: '#FFC107',
  error: '#DC3545',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const typography = {
  fontFamily: 'Inter', // add via expo-font in future
  h1: {fontSize: 32, fontWeight: '700', lineHeight: 40},
  h2: {fontSize: 24, fontWeight: '600', lineHeight: 32},
  body: {fontSize: 16, fontWeight: '400', lineHeight: 24},
  caption: {fontSize: 12, fontWeight: '400', lineHeight: 16},
} as const;

export const radius = {
  sm: 4,
  md: 8,
  lg: 12,
  round: 9999,
};
