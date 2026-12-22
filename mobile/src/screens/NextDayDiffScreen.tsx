import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DiffBadge, DiffBadgeStrip } from '../components/DiffBadge';
import { MatteCard } from '../components/MatteCard';
import { useWorkoutStore } from '../store/workoutStore';
import { COLORS, RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';

interface NextDayDiffScreenProps {
  onBackToPlan: () => void;
}

export const NextDayDiffScreen: React.FC<NextDayDiffScreenProps> = ({ onBackToPlan }) => {
  const {
    nextDayResult,
    activeBadges,
    applyNextDayAsToday,
  } = useWorkoutStore();

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <Pressable onPress={onBackToPlan} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Back to Today</Text>
        </Pressable>
        <Text style={styles.kicker}>NEXT-DAY DIFF VIEW</Text>
      </View>

      <DiffBadgeStrip badges={activeBadges} />

      {!nextDayResult ? (
        <MatteCard>
          <Text style={styles.title}>No Next-Day Mutation Generated Yet</Text>
          <Text style={styles.body}>
            Complete a session or tap &ldquo;Log Pre/Post Feedback&rdquo; on Today&apos;s Plan
            to compute your carried-forward moves and targeted post-workout recovery swap.
          </Text>
          <Pressable onPress={onBackToPlan} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>Return to Today&apos;s Plan</Text>
          </Pressable>
        </MatteCard>
      ) : (
        <>
          <MatteCard variant="panel">
            <View style={styles.metaHeader}>
              <Text style={styles.title}>
                Day {nextDayResult.target_day_number} Mutated Plan
              </Text>
              <Text style={styles.sourcePill}>
                {nextDayResult.mutation_source.toUpperCase()}
              </Text>
            </View>
            <Text style={styles.body}>
              Baseline {nextDayResult.baseline_plan.total_duration_minutes}m -&gt; Mutated{' '}
              {nextDayResult.mutated_plan.total_duration_minutes}m (Strict Ceiling:{' '}
              {nextDayResult.diff_summary.ceiling_enforced_minutes}m)
            </Text>
            {nextDayResult.llm_note ? (
              <Text style={styles.llmNote}>{nextDayResult.llm_note}</Text>
            ) : null}
          </MatteCard>

          <MatteCard>
            <Text style={styles.sectionHeader}>EXPLICIT DIFF BREAKDOWN</Text>
            {nextDayResult.diff_badges.map((badge) => (
              <View key={badge.label} style={styles.diffRow}>
                <View style={styles.diffBadgeHeader}>
                  <DiffBadge label={badge.label} active={badge.active} />
                </View>
                <Text style={styles.body}>{badge.reason}</Text>
                {badge.affected_items.map((item) => (
                  <Text key={item} style={styles.affectedItem}>
                    • {item}
                  </Text>
                ))}
              </View>
            ))}
          </MatteCard>

          <MatteCard>
            <Text style={styles.sectionHeader}>
              POST-WORKOUT RECOVERY &amp; BATH NOTES
            </Text>
            {nextDayResult.mutated_plan.post_workout_block.targeted_relief_exercises.map(
              (ex) => (
                <View key={ex.exercise_id} style={styles.reliefRow}>
                  <Text style={styles.reliefName}>{ex.name}</Text>
                  <Text style={styles.reliefMeta}>
                    {Math.round((ex.duration_sec / 60) * 10) / 10} min · {ex.target_region}
                  </Text>
                </View>
              )
            )}
            <Text style={styles.bathBox}>
              {nextDayResult.diff_summary.bath_recovery_notes}
            </Text>
          </MatteCard>

          <Pressable
            onPress={() => {
              applyNextDayAsToday();
              onBackToPlan();
            }}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>Adopt Mutated Plan for Next Session</Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.canvas },
  content: { padding: SPACING.md, paddingBottom: 42 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  backBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
  },
  backBtnText: { fontSize: 12, fontWeight: '600', color: COLORS.textPrimary },
  kicker: { fontSize: 11, fontWeight: '700', letterSpacing: 1.0, color: COLORS.accentAmber },
  metaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  title: { ...TYPOGRAPHY.title },
  sourcePill: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.accentTeal,
    borderWidth: 1,
    borderColor: COLORS.accentTeal,
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  body: { ...TYPOGRAPHY.body, color: COLORS.textSecondary, marginTop: 4 },
  llmNote: { ...TYPOGRAPHY.caption, color: COLORS.accentTeal, marginTop: 6 },
  sectionHeader: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.0,
    color: COLORS.textMuted,
    marginBottom: 10,
  },
  diffRow: {
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.hairlineBorder,
  },
  diffBadgeHeader: { flexDirection: 'row', marginBottom: 6 },
  affectedItem: { fontSize: 12, color: COLORS.textPrimary, marginTop: 3, paddingLeft: 4 },
  reliefRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderTopWidth: 1,
    borderTopColor: COLORS.hairlineBorder,
  },
  reliefName: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  reliefMeta: { fontSize: 12, color: COLORS.accentTeal },
  bathBox: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.panel,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.metallicForestSage,
    padding: 10,
    marginTop: 10,
  },
  primaryBtn: {
    backgroundColor: COLORS.accentTeal,
    borderRadius: RADII.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  primaryBtnText: { color: COLORS.canvas, fontWeight: '700', fontSize: 14 },
});
