import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { DiffBadge, DiffBadgeStrip } from '../components/DiffBadge';
import { FeedbackModal } from '../components/FeedbackModal';
import { MatteCard } from '../components/MatteCard';
import { useWorkoutStore } from '../store/workoutStore';
import { COLORS, EDITORIAL, RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';
import { ExerciseItem } from '../types/workout';

interface TodayPlanScreenProps {
  onStartPlayer: () => void;
  onOpenDiff: () => void;
}

export const TodayPlanScreen: React.FC<TodayPlanScreenProps> = ({
  onStartPlayer,
  onOpenDiff,
}) => {
  const {
    currentPlan,
    userProfile,
    activeBadges,
    offlineMode,
    apiBaseUrl,
    history,
    nextDayResult,
    syncQueue,
    syncStatus,
    lastSyncNote,
    applyOptionalTemplate,
    switchDay,
    updateExerciseInPlan,
    flushOfflineQueue,
    submitFeedbackAndMutate,
    resetWorkspace,
  } = useWorkoutStore();
  const [feedbackVisible, setFeedbackVisible] = useState(false);
  const [editingTarget, setEditingTarget] = useState<{
    block: 'warmup' | 'main';
    exercise: ExerciseItem;
  } | null>(null);
  const [editName, setEditName] = useState('');
  const [editDuration, setEditDuration] = useState('');
  const [editReps, setEditReps] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  if (!currentPlan) {
    return null;
  }

  const openEditor = (block: 'warmup' | 'main', ex: ExerciseItem) => {
    setEditingTarget({ block, exercise: ex });
    setEditName(ex.name);
    setEditDuration(String(ex.duration_sec));
    setEditReps(ex.reps ? String(ex.reps) : '');
    setEditError(null);
  };

  const handleSaveExercise = () => {
    if (!editingTarget) return;
    const parsedDuration = Number(editDuration);
    if (!Number.isFinite(parsedDuration) || parsedDuration < 30) {
      setEditError('Duration must be at least 30 seconds.');
      return;
    }
    const parsedReps = editReps.trim() ? Number(editReps) : null;
    if (parsedReps !== null && (!Number.isFinite(parsedReps) || parsedReps < 1)) {
      setEditError('Reps must be at least 1.');
      return;
    }
    const err = updateExerciseInPlan(
      editingTarget.block,
      editingTarget.exercise.exercise_id,
      {
        name: editName,
        duration_sec: parsedDuration,
        reps: parsedReps,
      }
    );
    if (err) {
      setEditError(err);
      return;
    }
    setEditingTarget(null);
  };

  const rpeColor = (rpe?: number | null) => {
    if (!rpe) return COLORS.textMuted;
    if (rpe >= 4) return COLORS.alertTerracotta;
    if (rpe === 3) return COLORS.accentAmber;
    return COLORS.accentTeal;
  };

  const renderExerciseRow = (
    ex: ExerciseItem,
    editableBlock?: 'warmup' | 'main'
  ) => (
    <View key={ex.exercise_id} style={styles.exRow}>
      <View style={{ flex: 1 }}>
        <View style={styles.exHeader}>
          <Text style={styles.exName}>{ex.name}</Text>
          <View style={styles.exHeaderActions}>
            {ex.diff_badge && <DiffBadge label={ex.diff_badge} active compact />}
            {editableBlock ? (
              <Pressable
                onPress={() => openEditor(editableBlock, ex)}
                style={styles.editBtn}
              >
                <Text style={styles.editBtnText}>Edit</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
        <Text style={[styles.exMeta, styles.tabularText]}>
          {Math.round((ex.duration_sec / 60) * 10) / 10} min · {ex.sets} set(s)
          {ex.reps ? ` · ${ex.reps} reps` : ''} · {ex.pose_view_mode.toUpperCase()} view
        </Text>
        {ex.diff_note ? <Text style={styles.diffNote}>{ex.diff_note}</Text> : null}
      </View>
    </View>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>
            DAY {currentPlan.day_number} · {currentPlan.schedule_window.toUpperCase()}
          </Text>
          <Text style={styles.heroTitle}>{currentPlan.title}</Text>
        </View>
        <View style={styles.topActions}>
          <View style={styles.statusPill}>
            <Text style={styles.statusText}>{offlineMode ? 'OFFLINE CACHE' : 'API SYNCED'}</Text>
          </View>
          <Pressable onPress={resetWorkspace} style={styles.resetPill}>
            <Text style={styles.resetText}>Reset / Start Fresh</Text>
          </Pressable>
        </View>
      </View>

      {syncQueue.length > 0 || lastSyncNote ? (
        <View style={styles.syncRow}>
          <Text style={styles.syncNote} numberOfLines={2}>
            {lastSyncNote || 'Sync ready'}
          </Text>
          {syncQueue.length > 0 ? (
            <Pressable onPress={flushOfflineQueue} style={styles.flushBtn}>
              <Text style={styles.flushBtnText}>
                {syncStatus === 'syncing'
                  ? 'Syncing...'
                  : `Flush Queue (${syncQueue.length})`}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <Text style={styles.focusText}>{currentPlan.focus}</Text>

      <View style={styles.daySwitcherRow}>
        {[1, 2, 3, 4, 5, 6, 7].map((day) => {
          const selected = currentPlan.day_number === day;
          return (
            <Pressable
              key={day}
              onPress={() => switchDay(day)}
              style={[styles.dayPill, selected && styles.dayPillActive]}
            >
              <Text style={[styles.dayPillText, selected && styles.dayPillTextActive]}>
                D{day}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <DiffBadgeStrip badges={activeBadges} />

      <MatteCard variant="panel" style={styles.trendCard}>
        <View style={styles.trendHeader}>
          <Text style={styles.trendTitle}>WEEKLY STIFFNESS &amp; BATH RECOVERY</Text>
          <Text style={styles.trendRate}>
            Bath {Math.round(history.bath_taken_rate * 100)}%
            {history.avg_stamina_rpe !== null && history.avg_stamina_rpe !== undefined
              ? ` · Avg RPE ${history.avg_stamina_rpe}`
              : ''}
          </Text>
        </View>
        {history.items.length === 0 ? (
          <Text style={styles.trendEmpty}>
            No sessions logged yet{apiBaseUrl ? ` (${apiBaseUrl})` : ' (offline-first)'}. Log feedback to populate trend.
          </Text>
        ) : (
          <View style={styles.trendStrip}>
            {history.items.slice(0, 7).map((entry) => (
              <View key={entry.session_id} style={styles.trendNode}>
                <Text style={styles.trendDay}>D{entry.day_number}</Text>
                <View
                  style={[
                    styles.trendRpePill,
                    { borderColor: rpeColor(entry.stamina_rpe) },
                  ]}
                >
                  <Text style={[styles.trendRpeText, { color: rpeColor(entry.stamina_rpe) }]}>
                    {entry.stamina_rpe ? `R${entry.stamina_rpe}` : '--'}
                  </Text>
                </View>
                <View
                  style={[
                    styles.trendBathDot,
                    {
                      backgroundColor: entry.bath_taken
                        ? COLORS.metallicForestSage
                        : COLORS.card,
                      borderColor: entry.bath_taken
                        ? COLORS.metallicForestSage
                        : COLORS.hairlineBorder,
                    },
                  ]}
                >
                  <Text style={styles.trendBathLabel}>
                    {entry.bath_taken ? 'B' : '-'}
                  </Text>
                </View>
                <Text style={styles.trendFlag} numberOfLines={1}>
                  {entry.post_muscle_flags[0]?.replace('_', ' ') || 'clear'}
                </Text>
              </View>
            ))}
          </View>
        )}
      </MatteCard>

      <MatteCard variant="panel" style={styles.metricsCard}>
        <View style={styles.metricItem}>
          <Text style={[styles.metricValue, styles.tabularText]}>
            {currentPlan.total_duration_minutes}m
          </Text>
          <Text style={styles.metricLabel}>
            Ceiling &lt;={Math.min(40, userProfile?.target_duration_minutes ?? 40)}m
          </Text>
        </View>
        <View style={styles.metricDivider} />
        <View style={styles.metricItem}>
          <Text style={styles.metricValue}>{currentPlan.floor_space_footprint}</Text>
          <Text style={styles.metricLabel}>Floor Space</Text>
        </View>
        <View style={styles.metricDivider} />
        <View style={styles.metricItem}>
          <Text style={styles.metricValue}>0 Impact</Text>
          <Text style={styles.metricLabel}>No Run / Jump</Text>
        </View>
      </MatteCard>

      <MatteCard>
        <View style={styles.blockHeader}>
          <Text style={styles.blockTitle}>{currentPlan.warmup_block.title}</Text>
          {currentPlan.warmup_block.diff_badge && (
            <DiffBadge label={currentPlan.warmup_block.diff_badge} active compact />
          )}
        </View>
        {currentPlan.warmup_block.exercises.map((ex) => renderExerciseRow(ex, 'warmup'))}
      </MatteCard>

      <MatteCard>
        <View style={styles.blockHeader}>
          <Text style={styles.blockTitle}>{currentPlan.main_workout.title}</Text>
          {currentPlan.main_workout.carried_forward_count > 0 && (
            <DiffBadge label="Carried Forward" active compact />
          )}
        </View>
        {currentPlan.main_workout.exercises.map((ex) => renderExerciseRow(ex, 'main'))}
      </MatteCard>

      <MatteCard>
        <View style={styles.blockHeader}>
          <Text style={styles.blockTitle}>Mandatory Post-Workout Block</Text>
          {currentPlan.post_workout_block.diff_badge && (
            <DiffBadge label={currentPlan.post_workout_block.diff_badge} active compact />
          )}
        </View>
        {currentPlan.post_workout_block.targeted_relief_exercises.length > 0 && (
          <View style={styles.subGroup}>
            <Text style={styles.subGroupTitle}>TARGETED RELIEF (5-7 MIN)</Text>
            {currentPlan.post_workout_block.targeted_relief_exercises.map((ex) =>
              renderExerciseRow(ex)
            )}
          </View>
        )}
        <View style={styles.subGroup}>
          <Text style={styles.subGroupTitle}>FULL-BODY DECOMPRESSION</Text>
          {currentPlan.post_workout_block.decompression_exercises.map((ex) =>
            renderExerciseRow(ex)
          )}
        </View>
        <Text style={styles.bathNote}>{currentPlan.post_workout_block.bath_recovery_note}</Text>
      </MatteCard>

      <View style={styles.ctaStack}>
        <Pressable onPress={onStartPlayer} style={styles.primaryCta}>
          <Text style={styles.primaryCtaText}>Start Guided Session</Text>
        </Pressable>
        <View style={styles.secondaryRow}>
          <Pressable onPress={() => setFeedbackVisible(true)} style={styles.secondaryCta}>
            <Text style={styles.secondaryCtaText}>Log Pre/Post Feedback</Text>
          </Pressable>
          <Pressable onPress={onOpenDiff} style={styles.secondaryCta}>
            <Text style={styles.secondaryCtaText}>
              {nextDayResult ? 'View Next-Day Diff' : 'Next-Day Diff'}
            </Text>
          </Pressable>
        </View>
        {!userProfile?.use_seed_template ? (
          <Pressable
            onPress={() => applyOptionalTemplate(1)}
            style={styles.templateCta}
          >
            <Text style={styles.templateCtaText}>
              Optional: Load 7-Day Full-Body Template
            </Text>
          </Pressable>
        ) : null}
      </View>

      <FeedbackModal
        visible={feedbackVisible}
        plan={currentPlan}
        activeBadges={activeBadges}
        onClose={() => setFeedbackVisible(false)}
        onSubmit={async (fb) => {
          await submitFeedbackAndMutate(fb);
          onOpenDiff();
        }}
      />

      <Modal visible={editingTarget !== null} animationType="fade" transparent>
        <View style={styles.editModalBackdrop}>
          <View style={styles.editModalCard}>
            <Text style={styles.editModalTitle}>Edit Exercise</Text>
            <Text style={styles.editFieldLabel}>EXERCISE NAME (ZERO IMPACT)</Text>
            <TextInput
              value={editName}
              onChangeText={setEditName}
              style={styles.editInput}
              placeholderTextColor={COLORS.textMuted}
            />
            <Text style={styles.editFieldLabel}>DURATION (SECONDS, 30-600)</Text>
            <TextInput
              value={editDuration}
              onChangeText={setEditDuration}
              keyboardType="numeric"
              style={styles.editInput}
              placeholderTextColor={COLORS.textMuted}
            />
            <Text style={styles.editFieldLabel}>REPS (OPTIONAL)</Text>
            <TextInput
              value={editReps}
              onChangeText={setEditReps}
              keyboardType="numeric"
              placeholder="Timed hold"
              style={styles.editInput}
              placeholderTextColor={COLORS.textMuted}
            />
            {editError ? <Text style={styles.editErrorText}>{editError}</Text> : null}
            <View style={styles.editActions}>
              <Pressable
                onPress={() => setEditingTarget(null)}
                style={styles.secondaryCta}
              >
                <Text style={styles.secondaryCtaText}>Cancel</Text>
              </Pressable>
              <Pressable onPress={handleSaveExercise} style={styles.saveEditBtn}>
                <Text style={styles.primaryCtaText}>Save Change</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.canvas },
  content: { padding: SPACING.md, paddingBottom: 40 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.0,
    color: COLORS.accentTeal,
    marginBottom: 4,
  },
  heroTitle: { ...TYPOGRAPHY.hero, maxWidth: 250 },
  statusPill: {
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.metallicForestSage,
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  statusText: { fontSize: 10, fontWeight: '700', color: COLORS.textSecondary },
  topActions: { alignItems: 'flex-end', gap: 6 },
  resetPill: {
    backgroundColor: EDITORIAL.terracottaSoft,
    borderWidth: 1,
    borderColor: COLORS.alertTerracotta,
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  resetText: { fontSize: 10, fontWeight: '700', color: COLORS.alertTerracotta },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 8,
    marginBottom: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
  },
  syncNote: { flex: 1, fontSize: 11, color: COLORS.textSecondary },
  flushBtn: {
    backgroundColor: COLORS.accentAmber,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  flushBtnText: { fontSize: 11, fontWeight: '700', color: COLORS.canvas },
  templateCta: {
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.metallicForestSage,
    borderRadius: RADII.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  templateCtaText: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '600' },
  focusText: { ...TYPOGRAPHY.caption, marginTop: 6, marginBottom: SPACING.md },
  trendCard: { paddingVertical: 12, marginBottom: SPACING.md },
  trendHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  trendTitle: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.0,
    color: COLORS.textMuted,
  },
  trendRate: { fontSize: 11, fontWeight: '600', color: COLORS.accentTeal },
  trendEmpty: { fontSize: 12, color: COLORS.textSecondary },
  trendStrip: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  trendNode: {
    minWidth: 42,
    flex: 1,
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    borderRadius: RADII.sm,
    paddingVertical: 6,
    paddingHorizontal: 4,
    gap: 4,
  },
  trendDay: { fontSize: 10, fontWeight: '700', color: COLORS.textSecondary },
  trendRpePill: {
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  trendRpeText: { fontSize: 10, fontWeight: '700' },
  trendBathDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trendBathLabel: { fontSize: 9, fontWeight: '700', color: COLORS.textPrimary },
  trendFlag: { fontSize: 9, color: COLORS.textMuted },
  metricsCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  metricItem: { flex: 1, alignItems: 'center' },
  metricValue: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  metricLabel: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  metricDivider: { width: 1, height: 28, backgroundColor: COLORS.hairlineBorder },
  blockHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  },
  blockTitle: { ...TYPOGRAPHY.title, flex: 1 },
  exRow: {
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: COLORS.hairlineBorder,
  },
  exHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  exName: { fontSize: 14, fontWeight: '600', color: COLORS.textPrimary },
  exMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 3 },
  diffNote: { fontSize: 11, color: COLORS.accentAmber, marginTop: 3 },
  subGroup: { marginTop: 6 },
  subGroupTitle: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: COLORS.textMuted,
    marginBottom: 4,
  },
  bathNote: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.panel,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.metallicForestSage,
    padding: 10,
    marginTop: 10,
  },
  ctaStack: { gap: 10, marginTop: 4 },
  primaryCta: {
    backgroundColor: COLORS.accentTeal,
    borderRadius: RADII.md,
    paddingVertical: 15,
    alignItems: 'center',
  },
  primaryCtaText: { color: COLORS.canvas, fontSize: 15, fontWeight: '700' },
  secondaryRow: { flexDirection: 'row', gap: 10 },
  secondaryCta: {
    flex: 1,
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    borderRadius: RADII.md,
    paddingVertical: 13,
    alignItems: 'center',
  },
  secondaryCtaText: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '600' },
  tabularText: { fontVariant: ['tabular-nums'] },
  daySwitcherRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: SPACING.md,
  },
  dayPill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    alignItems: 'center',
  },
  dayPillActive: {
    borderColor: EDITORIAL.bronze,
    backgroundColor: EDITORIAL.bronzeSoft,
  },
  dayPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  dayPillTextActive: { color: EDITORIAL.bronze },
  exHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  editBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
  },
  editBtnText: { fontSize: 10, fontWeight: '700', color: COLORS.accentTeal },
  editModalBackdrop: {
    flex: 1,
    backgroundColor: EDITORIAL.modalBackdrop,
    justifyContent: 'center',
    padding: SPACING.md,
  },
  editModalCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    borderTopColor: COLORS.metallicRimTop,
    padding: SPACING.md,
  },
  editModalTitle: { ...TYPOGRAPHY.title, marginBottom: 8 },
  editFieldLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: COLORS.textMuted,
    marginTop: 8,
    marginBottom: 4,
  },
  editInput: {
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: COLORS.textPrimary,
    fontSize: 14,
  },
  editErrorText: {
    color: COLORS.alertTerracotta,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 8,
  },
  editActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  saveEditBtn: {
    flex: 1,
    backgroundColor: COLORS.accentTeal,
    borderRadius: RADII.md,
    paddingVertical: 13,
    alignItems: 'center',
  },
});
