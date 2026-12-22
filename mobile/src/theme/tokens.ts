/**
 * Warm Linen Editorial Studio Theme & Color System.
 * Strictly zero black (#000) and zero blue/slate-blue surfaces or accents.
 */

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
  modalBackdrop: 'rgba(42, 33, 27, 0.52)',
} as const;

export const COLORS = {
  canvas: EDITORIAL.linen,
  card: EDITORIAL.ivory,
  panel: EDITORIAL.recessed,
  hairlineBorder: EDITORIAL.border,
  metallicRimTop: EDITORIAL.ivory,
  metallicRimBottom: EDITORIAL.border,
  textPrimary: EDITORIAL.ink,
  textSecondary: EDITORIAL.inkSecondary,
  textMuted: EDITORIAL.inkMuted,
  accentTeal: EDITORIAL.bronze,
  accentAmber: EDITORIAL.bronze,
  alertTerracotta: EDITORIAL.terracotta,
  metallicForestSage: EDITORIAL.sage,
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
