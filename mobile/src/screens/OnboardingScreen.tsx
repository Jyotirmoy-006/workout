import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { MatteCard } from '../components/MatteCard';
import { useWorkoutStore } from '../store/workoutStore';
import { COLORS, RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';
import { LlmProviderChoice } from '../types/workout';

const GOAL_OPTIONS = [
  'Posture Alignment',
  'Winter Mobility',
  'Hip Decompression',
  'Low-Impact Stamina',
  'Upper Back Relief',
];

const LLM_OPTIONS: { value: LlmProviderChoice; label: string }[] = [
  { value: 'none', label: 'Offline Deterministic' },
  { value: 'auto', label: 'Auto (Free Key)' },
  { value: 'gemini', label: 'Gemini Flash' },
  { value: 'groq', label: 'Groq Free' },
];

export const OnboardingScreen: React.FC = () => {
  const { completeOnboarding, loading } = useWorkoutStore();

  // Strictly blank initial inputs — zero pre-populated active plans or forced defaults
  const [durationText, setDurationText] = useState('');
  const [daysText, setDaysText] = useState('');
  const [timeWindow, setTimeWindow] = useState('');
  const [goals, setGoals] = useState<string[]>([]);
  const [floorSpace, setFloorSpace] = useState('');
  const [equipment, setEquipment] = useState('');
  const [coldThresholdText, setColdThresholdText] = useState('');
  const [apiUrl, setApiUrl] = useState('');
  const [llmProvider, setLlmProvider] = useState<LlmProviderChoice>('none');
  const [validationError, setValidationError] = useState<string | null>(null);

  const toggleGoal = (goal: string) => {
    setGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]
    );
  };

  const handleStart = async (useSeedTemplate: boolean) => {
    const parsedDuration = Number(durationText.trim());
    const parsedDays = Number(daysText.trim());
    const parsedThreshold = Number(coldThresholdText.trim());

    if (!Number.isFinite(parsedDuration) || parsedDuration < 10 || parsedDuration > 40) {
      setValidationError('Enter a target session duration between 10 and 40 minutes.');
      return;
    }
    if (!Number.isFinite(parsedDays) || parsedDays < 1 || parsedDays > 7) {
      setValidationError('Enter training days per week between 1 and 7.');
      return;
    }
    if (!timeWindow.trim()) {
      setValidationError('Enter your preferred daily schedule window.');
      return;
    }
    if (goals.length === 0) {
      setValidationError('Select at least one posture or mobility goal.');
      return;
    }
    if (!floorSpace.trim()) {
      setValidationError('Enter your available floor space limit.');
      return;
    }
    if (!equipment.trim()) {
      setValidationError('Specify available equipment (e.g. None / Mat only).');
      return;
    }
    if (!Number.isFinite(parsedThreshold) || parsedThreshold < -10 || parsedThreshold > 30) {
      setValidationError('Enter a cold-weather warm-up threshold between -10 and 30 C.');
      return;
    }

    setValidationError(null);
    await completeOnboarding({
      target_duration_minutes: Math.round(parsedDuration),
      days_per_week: Math.round(parsedDays),
      preferred_time_window: timeWindow.trim(),
      goals,
      floor_space_footprint: floorSpace.trim(),
      equipment: equipment.trim(),
      cold_temp_threshold_c: parsedThreshold,
      llm_provider: llmProvider,
      api_base_url: apiUrl.trim(),
      use_seed_template: useSeedTemplate,
      seed_day_number: 1,
    });
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.kicker}>FRESH START · ZERO PRE-FILLED DEFAULTS</Text>
      <Text style={styles.title}>Configure Your Indoor Routine</Text>
      <Text style={styles.subtitle}>
        Nothing is pre-loaded. Enter your own schedule, space, weather threshold, and backend mode.
      </Text>

      <MatteCard>
        <Text style={styles.label}>TARGET SESSION DURATION (10–40 MIN)</Text>
        <TextInput
          value={durationText}
          onChangeText={setDurationText}
          placeholder="e.g. 35"
          placeholderTextColor={COLORS.textMuted}
          keyboardType="numeric"
          style={styles.input}
        />

        <Text style={styles.label}>DAYS PER WEEK (1–7)</Text>
        <TextInput
          value={daysText}
          onChangeText={setDaysText}
          placeholder="e.g. 5"
          placeholderTextColor={COLORS.textMuted}
          keyboardType="numeric"
          style={styles.input}
        />

        <Text style={styles.label}>PREFERRED TIME WINDOW</Text>
        <TextInput
          value={timeWindow}
          onChangeText={setTimeWindow}
          placeholder="e.g. 12:30 PM Pre-Bath / Pre-Lunch"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />

        <Text style={styles.label}>GOALS (SELECT ONE OR MORE)</Text>
        <View style={styles.chipWrap}>
          {GOAL_OPTIONS.map((goal) => {
            const active = goals.includes(goal);
            return (
              <Pressable
                key={goal}
                onPress={() => toggleGoal(goal)}
                style={[styles.chip, active && styles.chipActiveTeal]}
              >
                <Text style={styles.chipText}>{goal}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>FLOOR SPACE LIMIT</Text>
        <TextInput
          value={floorSpace}
          onChangeText={setFloorSpace}
          placeholder="e.g. 2.0m x 1.5m"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />

        <Text style={styles.label}>EQUIPMENT AVAILABLE</Text>
        <TextInput
          value={equipment}
          onChangeText={setEquipment}
          placeholder="e.g. None (Floor Mat Only)"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />

        <Text style={styles.label}>COLD WEATHER WARM-UP THRESHOLD (°C)</Text>
        <TextInput
          value={coldThresholdText}
          onChangeText={setColdThresholdText}
          placeholder="e.g. 16 or 18"
          placeholderTextColor={COLORS.textMuted}
          keyboardType="numeric"
          style={styles.input}
        />
      </MatteCard>

      <MatteCard variant="panel">
        <Text style={styles.label}>API ENDPOINT (OPTIONAL — LEAVE BLANK FOR OFFLINE-FIRST)</Text>
        <TextInput
          value={apiUrl}
          onChangeText={setApiUrl}
          placeholder="e.g. http://192.168.1.42:8000"
          placeholderTextColor={COLORS.textMuted}
          autoCapitalize="none"
          style={styles.input}
        />

        <Text style={styles.label}>ADAPTATION PROVIDER</Text>
        <View style={styles.chipWrap}>
          {LLM_OPTIONS.map((opt) => {
            const active = llmProvider === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setLlmProvider(opt.value)}
                style={[styles.chip, active && styles.chipActiveSage]}
              >
                <Text style={styles.chipText}>{opt.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </MatteCard>

      {validationError ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{validationError}</Text>
        </View>
      ) : null}

      <View style={styles.ctaStack}>
        <Pressable
          onPress={() => handleStart(false)}
          disabled={loading}
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryText}>Create Custom Baseline Plan</Text>
        </Pressable>
        <Pressable
          onPress={() => handleStart(true)}
          disabled={loading}
          style={styles.secondaryBtn}
        >
          <Text style={styles.secondaryText}>
            Apply Optional 7-Day Posture Template
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.canvas },
  content: { padding: SPACING.md, paddingBottom: 44 },
  kicker: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.0,
    color: COLORS.accentTeal,
    marginBottom: 4,
  },
  title: { ...TYPOGRAPHY.hero, marginBottom: 4 },
  subtitle: { ...TYPOGRAPHY.caption, marginBottom: SPACING.md },
  label: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: COLORS.textMuted,
    marginTop: 10,
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.textPrimary,
    fontSize: 14,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
  },
  chipActiveTeal: {
    borderColor: COLORS.accentTeal,
    backgroundColor: 'rgba(42, 157, 143, 0.2)',
  },
  chipActiveSage: {
    borderColor: COLORS.metallicForestSage,
    backgroundColor: 'rgba(61, 107, 94, 0.28)',
  },
  chipText: { fontSize: 12, fontWeight: '600', color: COLORS.textPrimary },
  errorBanner: {
    backgroundColor: 'rgba(201, 93, 75, 0.16)',
    borderWidth: 1,
    borderColor: COLORS.alertTerracotta,
    borderRadius: RADII.sm,
    padding: 10,
    marginBottom: SPACING.sm,
  },
  errorText: { fontSize: 12, fontWeight: '600', color: COLORS.alertTerracotta },
  ctaStack: { gap: 10 },
  primaryBtn: {
    backgroundColor: COLORS.accentTeal,
    borderRadius: RADII.md,
    paddingVertical: 15,
    alignItems: 'center',
  },
  primaryText: { color: COLORS.canvas, fontSize: 14, fontWeight: '700' },
  secondaryBtn: {
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.metallicForestSage,
    borderRadius: RADII.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryText: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '600' },
});
