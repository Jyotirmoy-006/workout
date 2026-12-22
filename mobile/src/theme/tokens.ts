/**
 * Strict Dark Minimalist Matte UI Theme & Color System.
 * Zero neon clutter; restrained metallic forest-sage (#3D6B5E) only.
 */

export const COLORS = {
  canvas: '#0B0F12',
  card: '#131A20',
  panel: '#1B242C',
  hairlineBorder: 'rgba(180,205,215,0.14)',
  metallicRimTop: 'rgba(236,242,245,0.09)',
  metallicRimBottom: 'rgba(0,0,0,0.45)',
  textPrimary: '#ECF2F5',
  textSecondary: '#9AAAB5',
  textMuted: '#687884',
  accentTeal: '#2A9D8F',
  accentAmber: '#D99B26',
  alertTerracotta: '#C95D4B',
  metallicForestSage: '#3D6B5E',
} as const;

export const EDITORIAL = {
  linen: '#F4EFE8',
  ivory: '#FCF9F4',
  recessed: '#F7F2EA',
  border: '#DED4C6',
  borderBronze: 'rgba(158, 94, 36, 0.30)',
  borderSage: 'rgba(79, 104, 86, 0.34)',
  ink: '#2A211B',
  inkSecondary: '#6B5D53',
  inkMuted: '#8C7D70',
  bronze: '#9E5E24',
  bronzeSoft: 'rgba(158, 94, 36, 0.11)',
  sage: '#4F6856',
  sageSoft: 'rgba(79, 104, 86, 0.12)',
  terracotta: '#B55A42',
  terracottaSoft: 'rgba(181, 90, 66, 0.11)',
  shadowInk: 'rgba(42, 33, 27, 0.08)',
  scrimWarm: 'rgba(244, 239, 232, 0.90)',
} as const;

export const SPACING = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
} as const;

export const RADII = {
  sm: 8,
  md: 14,
  lg: 18,
  pill: 999,
} as const;

export const TYPOGRAPHY = {
  hero: { fontSize: 22, fontWeight: '700' as const, letterSpacing: 0.2, color: COLORS.textPrimary },
  title: { fontSize: 17, fontWeight: '600' as const, letterSpacing: 0.15, color: COLORS.textPrimary },
  subtitle: { fontSize: 13, fontWeight: '600' as const, letterSpacing: 0.6, color: COLORS.textSecondary },
  body: { fontSize: 14, fontWeight: '400' as const, lineHeight: 20, color: COLORS.textPrimary },
  caption: { fontSize: 12, fontWeight: '500' as const, lineHeight: 17, color: COLORS.textSecondary },
  mono: { fontSize: 12, fontWeight: '600' as const, fontVariant: ['tabular-nums' as const], color: COLORS.textPrimary },
};
