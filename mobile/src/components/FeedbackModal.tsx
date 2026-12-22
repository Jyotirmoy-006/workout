import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { COLORS, RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';
import {
  DayPlan,
  DiffBadgeInfo,
  MissedExerciseInput,
  MissReason,
  MuscleFlag,
  SessionFeedbackInput,
} from '../types/workout';
import { DiffBadgeStrip } from './DiffBadge';

interface FeedbackModalProps {
  visible: boolean;
  plan: DayPlan;
  activeBadges: DiffBadgeInfo[];
  onClose: () => void;
  onSubmit: (feedback: SessionFeedbackInput) => Promise<void>;
}

const MISS_REASONS: { value: MissReason; label: string }[] = [
  { value: 'too_stiff', label: 'Too Stiff' },
  { value: 'time_ran_out', label: 'Time Ran Out' },
  { value: 'space_issue', label: 'Space Issue' },
  { value: 'form_fatigue', label: 'Form Fatigue' },
];

const MUSCLE_FLAGS: { value: MuscleFlag; label: string }[] = [
  { value: 'hip_girdle', label: 'Hip Girdle' },
  { value: 'lower_back', label: 'Lower Back' },
  { value: 'shoulders', label: 'Shoulders' },
  { value: 'calves', label: 'Calves' },
  { value: 'neck', label: 'Neck' },
];

export const FeedbackModal: React.FC<FeedbackModalProps> = ({
  visible,
  plan,
  activeBadges,
  onClose,
  onSubmit,
}) => {
  // Zero pre-filled user soreness, stamina RPE, or bath assumptions
  const [missedMap, setMissedMap] = useState<Record<string, MissReason>>({});
  const [flags, setFlags] = useState<MuscleFlag[]>([]);
  const [rpe, setRpe] = useState<number | null>(null);
  const [completionRatio, setCompletionRatio] = useState<number | null>(null);
  const [bathTaken, setBathTaken] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const toggleFlag = (flag: MuscleFlag) => {
    setFlags((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag]
    );
  };

  const setMissedReason = (exerciseId: string, reason: MissReason | null) => {
    setMissedMap((prev) => {
      const next = { ...prev };
      if (reason === null) {
        delete next[exerciseId];
      } else {
        next[exerciseId] = reason;
      }
      return next;
    });
  };

  const handleConfirm = async () => {
    if (rpe === null || completionRatio === null) {
      setErrorMsg('Select both your Stamina RPE (1-5) and Completion Ratio before submitting.');
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const missedExercises: MissedExerciseInput[] = plan.main_workout.exercises
        .filter((ex) => missedMap[ex.exercise_id])
        .map((ex) => ({
          exercise_id: ex.exercise_id,
          name: ex.name,
          reason: missedMap[ex.exercise_id],
          target_region: ex.target_region,
          original_duration_sec: ex.duration_sec,
          original_reps: ex.reps ?? null,
        }));

      await onSubmit({
        missed_exercises: missedExercises,
        post_muscle_flags: flags,
        stamina_rpe: rpe,
        completion_ratio: completionRatio,
        bath_taken: bathTaken,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.title}>Pre/Post Session Feedback</Text>
            <Text style={styles.subtitle}>
              Drives tomorrow&apos;s carried-forward scaling &amp; post-workout swap ({plan.schedule_window}).
            </Text>

            <DiffBadgeStrip badges={activeBadges} />

            <Text style={styles.sectionLabel}>POST-SESSION STIFFNESS / MUSCLE FLAGS</Text>
            <View style={styles.chipWrap}>
              {MUSCLE_FLAGS.map((item) => {
                const selected = flags.includes(item.value);
                return (
                  <Pressable
                    key={item.value}
                    onPress={() => toggleFlag(item.value)}
                    style={[styles.chip, selected && styles.chipSelectedTeal]}
                  >
                    <Text style={styles.chipText}>{item.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.sectionLabel}>MISSED MAIN EXERCISES &amp; REASON</Text>
            {plan.main_workout.exercises.map((ex) => {
              const selectedReason = missedMap[ex.exercise_id] ?? null;
              return (
                <View key={ex.exercise_id} style={styles.missedRow}>
                  <Text style={styles.missedName}>{ex.name}</Text>
                  <View style={styles.chipWrap}>
                    <Pressable
                      onPress={() => setMissedReason(ex.exercise_id, null)}
                      style={[styles.chip, selectedReason === null && styles.chipSelectedSage]}
                    >
                      <Text style={styles.chipText}>Completed</Text>
                    </Pressable>
                    {MISS_REASONS.map((r) => (
                      <Pressable
                        key={r.value}
                        onPress={() => setMissedReason(ex.exercise_id, r.value)}
                        style={[
                          styles.chip,
                          selectedReason === r.value && styles.chipSelectedAmber,
                        ]}
                      >
                        <Text style={styles.chipText}>{r.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              );
            })}

            <Text style={styles.sectionLabel}>STAMINA RPE (1 EASY - 5 EXHAUSTED)</Text>
            <View style={styles.chipWrap}>
              {[1, 2, 3, 4, 5].map((val) => (
                <Pressable
                  key={val}
                  onPress={() => setRpe(val)}
                  style={[styles.chip, rpe === val && styles.chipSelectedAmber]}
                >
                  <Text style={styles.chipText}>RPE {val}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.sectionLabel}>COMPLETION RATIO</Text>
            <View style={styles.chipWrap}>
              {[0.5, 0.7, 0.85, 1.0].map((val) => (
                <Pressable
                  key={val}
                  onPress={() => setCompletionRatio(val)}
                  style={[styles.chip, completionRatio === val && styles.chipSelectedTeal]}
                >
                  <Text style={styles.chipText}>{Math.round(val * 100)}%</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.missedName}>Post-Session Warm Bath / Shower Taken?</Text>
                <Text style={TYPOGRAPHY.caption}>
                  Calibrates tomorrow&apos;s recovery guidance
                </Text>
              </View>
              <Switch
                value={bathTaken}
                onValueChange={setBathTaken}
                trackColor={{ false: COLORS.panel, true: COLORS.metallicForestSage }}
                thumbColor={COLORS.textPrimary}
              />
            </View>

            {errorMsg ? (
              <Text style={styles.validationText}>{errorMsg}</Text>
            ) : null}

            <View style={styles.actionsRow}>
              <Pressable onPress={onClose} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleConfirm}
                disabled={submitting}
                style={styles.submitBtn}
              >
                <Text style={styles.submitText}>
                  {submitting ? 'Mutating Plan...' : 'Generate Next-Day Diff'}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 9, 12, 0.86)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: RADII.lg,
    borderTopRightRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    borderTopColor: COLORS.metallicRimTop,
    padding: SPACING.md,
    maxHeight: '90%',
  },
  title: { ...TYPOGRAPHY.title, marginBottom: 4 },
  subtitle: { ...TYPOGRAPHY.caption, marginBottom: SPACING.md },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.0,
    color: COLORS.textMuted,
    marginTop: SPACING.sm,
    marginBottom: 8,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
  },
  chipSelectedTeal: {
    borderColor: COLORS.accentTeal,
    backgroundColor: 'rgba(42, 157, 143, 0.2)',
  },
  chipSelectedAmber: {
    borderColor: COLORS.accentAmber,
    backgroundColor: 'rgba(217, 155, 38, 0.2)',
  },
  chipSelectedSage: {
    borderColor: COLORS.metallicForestSage,
    backgroundColor: 'rgba(61, 107, 94, 0.26)',
  },
  chipText: { fontSize: 12, fontWeight: '600', color: COLORS.textPrimary },
  missedRow: {
    backgroundColor: COLORS.panel,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    padding: 10,
    marginBottom: 8,
  },
  missedName: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary, marginBottom: 6 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.panel,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    padding: 12,
    marginVertical: SPACING.sm,
  },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: SPACING.sm, marginBottom: SPACING.md },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: RADII.md,
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    alignItems: 'center',
  },
  cancelText: { color: COLORS.textSecondary, fontWeight: '600', fontSize: 14 },
  submitBtn: {
    flex: 2,
    paddingVertical: 13,
    borderRadius: RADII.md,
    backgroundColor: COLORS.accentTeal,
    alignItems: 'center',
  },
  submitText: { color: COLORS.canvas, fontWeight: '700', fontSize: 14 },
  validationText: {
    color: COLORS.alertTerracotta,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
});
