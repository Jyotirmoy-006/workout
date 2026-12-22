import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DiffBadge, DiffBadgeStrip } from '../components/DiffBadge';
import { FeedbackModal } from '../components/FeedbackModal';
import { MatteCard } from '../components/MatteCard';
import { PoseHudOverlay } from '../components/PoseHudOverlay';
import { useVoiceTimer } from '../hooks/useVoiceTimer';
import { useWorkoutStore } from '../store/workoutStore';
import { COLORS, RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';
import { ExerciseItem } from '../types/workout';

interface WorkoutPlayerScreenProps {
  onBackToPlan: () => void;
  onOpenDiff: () => void;
}

export const WorkoutPlayerScreen: React.FC<WorkoutPlayerScreenProps> = ({
  onBackToPlan,
  onOpenDiff,
}) => {
  const { currentPlan, activeBadges, submitFeedbackAndMutate } = useWorkoutStore();

  const timeline: ExerciseItem[] = useMemo(() => {
    if (!currentPlan) return [];
    return [
      ...currentPlan.warmup_block.exercises,
      ...currentPlan.main_workout.exercises,
      ...currentPlan.post_workout_block.targeted_relief_exercises,
      ...currentPlan.post_workout_block.decompression_exercises,
    ];
  }, [currentPlan]);

  const [stepIndex, setStepIndex] = useState(0);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [poseHudOpen, setPoseHudOpen] = useState(true);
  const [poseOccluded, setPoseOccluded] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const currentExercise = timeline[Math.min(stepIndex, Math.max(0, timeline.length - 1))];

  const { secondsLeft, isRunning, lastSpokenCue, toggle, reset } = useVoiceTimer({
    initialSeconds: currentExercise?.duration_sec ?? 60,
    exerciseName: currentExercise?.name ?? 'Session Step',
    breathingCue: currentExercise?.steps.breathing_cue ?? 'Breathe calmly.',
    ttsEnabled,
    externalPaused: poseOccluded,
  });

  if (!currentPlan || !currentExercise) {
    return null;
  }

  const formatClock = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <Pressable onPress={onBackToPlan} style={styles.navBtn}>
          <Text style={styles.navBtnText}>Back</Text>
        </Pressable>
        <Text style={styles.progressText}>
          STEP {stepIndex + 1} / {timeline.length} · {currentExercise.block.toUpperCase()}
        </Text>
        <Pressable onPress={() => setFeedbackOpen(true)} style={styles.navBtn}>
          <Text style={styles.navBtnText}>Finish / Log</Text>
        </Pressable>
      </View>

      <DiffBadgeStrip badges={activeBadges} />

      <MatteCard>
        <View style={styles.exTitleRow}>
          <Text style={styles.exTitle}>{currentExercise.name}</Text>
          {currentExercise.diff_badge && (
            <DiffBadge label={currentExercise.diff_badge} active compact />
          )}
        </View>
        {currentExercise.diff_note ? (
          <Text style={styles.diffNote}>{currentExercise.diff_note}</Text>
        ) : null}

        <View style={styles.timerBox}>
          <Text style={styles.clock}>{formatClock(secondsLeft)}</Text>
          <Text style={styles.timerMeta}>
            {poseOccluded
              ? 'PAUSED BY OCCLUSION GUARD'
              : `${currentExercise.sets} set(s)${
                  currentExercise.reps ? ` · ${currentExercise.reps} reps` : ''
                } · ${currentExercise.floor_footprint}`}
          </Text>
          <View style={styles.timerControls}>
            <Pressable onPress={toggle} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>
                {isRunning ? 'Pause' : 'Start Voice Timer'}
              </Text>
            </Pressable>
            <Pressable onPress={reset} style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnText}>Reset</Text>
            </Pressable>
            <Pressable
              onPress={() => setTtsEnabled((v) => !v)}
              style={[styles.secondaryBtn, ttsEnabled && styles.ttsActive]}
            >
              <Text style={styles.secondaryBtnText}>
                {ttsEnabled ? 'TTS On' : 'TTS Off'}
              </Text>
            </Pressable>
          </View>
          {lastSpokenCue ? (
            <Text style={styles.ttsCue}>Voice Cue: &ldquo;{lastSpokenCue}&rdquo;</Text>
          ) : null}
        </View>
      </MatteCard>

      <MatteCard variant="panel">
        <Text style={styles.cardsTitle}>GUIDED STEP CARDS</Text>
        <View style={styles.stepCard}>
          <Text style={styles.stepLabel}>1. SETUP</Text>
          <Text style={styles.stepBody}>{currentExercise.steps.setup}</Text>
        </View>
        <View style={styles.stepCard}>
          <Text style={styles.stepLabel}>2. EXECUTION</Text>
          <Text style={styles.stepBody}>{currentExercise.steps.execution}</Text>
        </View>
        <View style={styles.stepCard}>
          <Text style={[styles.stepLabel, { color: COLORS.accentTeal }]}>
            3. BREATHING CUE
          </Text>
          <Text style={styles.stepBody}>{currentExercise.steps.breathing_cue}</Text>
        </View>
        <View style={[styles.stepCard, { borderColor: COLORS.alertTerracotta }]}>
          <Text style={[styles.stepLabel, { color: COLORS.alertTerracotta }]}>
            4. COMMON MISTAKE
          </Text>
          <Text style={styles.stepBody}>{currentExercise.steps.common_mistake}</Text>
        </View>
      </MatteCard>

      <Pressable
        onPress={() => setPoseHudOpen((v) => !v)}
        style={styles.poseToggleBanner}
      >
        <Text style={styles.poseToggleText}>
          {poseHudOpen ? 'Hide On-Device Camera Pose HUD' : 'Show On-Device Camera Pose HUD'}
        </Text>
      </Pressable>

      {poseHudOpen && (
        <PoseHudOverlay
          initialViewMode={currentExercise.pose_view_mode}
          onOcclusionChange={setPoseOccluded}
        />
      )}

      <View style={styles.stepNavRow}>
        <Pressable
          disabled={stepIndex === 0}
          onPress={() => setStepIndex((i) => Math.max(0, i - 1))}
          style={[styles.stepNavBtn, stepIndex === 0 && styles.disabledBtn]}
        >
          <Text style={styles.secondaryBtnText}>Previous Move</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            if (stepIndex < timeline.length - 1) {
              setStepIndex((i) => i + 1);
            } else {
              setFeedbackOpen(true);
            }
          }}
          style={styles.nextStepBtn}
        >
          <Text style={styles.primaryBtnText}>
            {stepIndex < timeline.length - 1 ? 'Next Move' : 'Complete & Log Feedback'}
          </Text>
        </Pressable>
      </View>

      <FeedbackModal
        visible={feedbackOpen}
        plan={currentPlan}
        activeBadges={activeBadges}
        onClose={() => setFeedbackOpen(false)}
        onSubmit={async (fb) => {
          await submitFeedbackAndMutate(fb);
          onOpenDiff();
        }}
      />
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
  navBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
  },
  navBtnText: { fontSize: 12, fontWeight: '600', color: COLORS.textPrimary },
  progressText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary, letterSpacing: 0.7 },
  exTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  exTitle: { ...TYPOGRAPHY.hero, fontSize: 19, flex: 1 },
  diffNote: { fontSize: 12, color: COLORS.accentAmber, marginTop: 4 },
  timerBox: {
    marginTop: SPACING.md,
    backgroundColor: COLORS.panel,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    padding: SPACING.md,
    alignItems: 'center',
  },
  clock: {
    fontSize: 40,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    color: COLORS.textPrimary,
  },
  timerMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 4 },
  timerControls: { flexDirection: 'row', gap: 8, marginTop: SPACING.md },
  primaryBtn: {
    backgroundColor: COLORS.accentTeal,
    borderRadius: RADII.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  primaryBtnText: { color: COLORS.canvas, fontWeight: '700', fontSize: 13 },
  secondaryBtn: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  ttsActive: { borderColor: COLORS.metallicForestSage },
  secondaryBtnText: { color: COLORS.textPrimary, fontWeight: '600', fontSize: 13 },
  ttsCue: { ...TYPOGRAPHY.caption, marginTop: 10, fontStyle: 'italic', textAlign: 'center' },
  cardsTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.0,
    color: COLORS.textMuted,
    marginBottom: 8,
  },
  stepCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    padding: 12,
    marginBottom: 8,
  },
  stepLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 4 },
  stepBody: { ...TYPOGRAPHY.body, fontSize: 13 },
  poseToggleBanner: {
    backgroundColor: COLORS.panel,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  poseToggleText: { fontSize: 12, fontWeight: '600', color: COLORS.accentTeal },
  stepNavRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  stepNavBtn: {
    flex: 1,
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    borderRadius: RADII.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  disabledBtn: { opacity: 0.45 },
  nextStepBtn: {
    flex: 2,
    backgroundColor: COLORS.accentTeal,
    borderRadius: RADII.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
});
