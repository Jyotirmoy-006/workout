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
