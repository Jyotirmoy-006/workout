import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, RADII, SPACING } from '../theme/tokens';
import { DiffBadgeInfo, DiffBadgeLabel } from '../types/workout';

interface DiffBadgeProps {
  label: DiffBadgeLabel;
  active?: boolean;
  compact?: boolean;
}

const BADGE_PALETTE: Record<DiffBadgeLabel, { accent: string; bg: string }> = {
  'Carried Forward': {
    accent: COLORS.accentAmber,
    bg: 'rgba(217, 155, 38, 0.14)',
  },
  'Post-Workout Swapped': {
    accent: COLORS.accentTeal,
    bg: 'rgba(42, 157, 143, 0.15)',
  },
  'Warm-Up Extended': {
    accent: COLORS.metallicForestSage,
    bg: 'rgba(61, 107, 94, 0.22)',
  },
};

export const DiffBadge: React.FC<DiffBadgeProps> = ({
  label,
  active = true,
  compact = false,
}) => {
  const palette = BADGE_PALETTE[label];
  return (
    <View
      style={[
        styles.pill,
        compact && styles.pillCompact,
        {
          backgroundColor: active ? palette.bg : COLORS.panel,
          borderColor: active ? palette.accent : COLORS.hairlineBorder,
        },
      ]}
    >
      <View
        style={[
          styles.dot,
          { backgroundColor: active ? palette.accent : COLORS.textMuted },
        ]}
      />
      <Text
        style={[
          styles.label,
          compact && styles.labelCompact,
          { color: active ? COLORS.textPrimary : COLORS.textMuted },
        ]}
      >
        {label}
      </Text>
    </View>
  );
};

export const DiffBadgeStrip: React.FC<{ badges: DiffBadgeInfo[] }> = ({ badges }) => {
  return (
    <View style={styles.stripContainer}>
      <Text style={styles.stripHeader}>SESSION DIFF STATE</Text>
      <View style={styles.stripRow}>
        {badges.map((b) => (
          <DiffBadge key={b.label} label={b.label} active={b.active} compact />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  stripContainer: {
    backgroundColor: COLORS.panel,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    borderTopColor: COLORS.metallicRimTop,
    padding: SPACING.sm,
    marginBottom: SPACING.md,
  },
  stripHeader: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: COLORS.textMuted,
    marginBottom: 6,
  },
  stripRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
    gap: 6,
  },
  pillCompact: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  labelCompact: {
    fontSize: 10,
  },
});
