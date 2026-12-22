import React, { useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useWorkoutStore } from '../store/workoutStore';
import { EDITORIAL, RADII, SPACING } from '../theme/tokens';
import { LlmProviderChoice } from '../types/workout';

const GOAL_OPTIONS: { label: string; glyph: string }[] = [
  { label: 'Full-Body Conditioning', glyph: '◈' },
  { label: 'Low-Impact Stamina', glyph: '∿' },
  { label: 'Winter Mobility', glyph: '☀' },
  { label: 'Hip Decompression', glyph: '⌒' },
  { label: 'Upper Back Relief', glyph: '◠' },
  { label: 'Posture Alignment', glyph: '↕' },
];

const TEMPLATE_PREVIEW_DAYS = [
  { day: 'D1', focus: 'Full Body' },
  { day: 'D2', focus: 'Hip+Push' },
  { day: 'D3', focus: 'Upper+Leg' },
  { day: 'D4', focus: 'Condition' },
  { day: 'D5', focus: 'Leg+Upper' },
  { day: 'D6', focus: 'TotalFlow' },
  { day: 'D7', focus: 'Recovery' },
];

const LLM_OPTIONS: { value: LlmProviderChoice; label: string }[] = [
  { value: 'none', label: 'Offline Deterministic' },
  { value: 'auto', label: 'Auto (Free Key)' },
  { value: 'gemini', label: 'Gemini Flash' },
  { value: 'groq', label: 'Groq Free' },
];

const SERIF_FAMILY = Platform.select({
  ios: 'Georgia',
  android: 'serif',
  default: 'Georgia',
});

export const OnboardingScreen: React.FC = () => {
  const { completeOnboarding, loading, apiBaseUrl } = useWorkoutStore();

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
  const [photoFailed, setPhotoFailed] = useState<boolean>(false);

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
      setEquipment('');
      setValidationError('Specify available equipment (e.g. None / Mat only).');
      return;
    }
    if (!Number.isFinite(parsedThreshold) || parsedThreshold < -10 || parsedThreshold > 30) {
      setValidationError('Enter a cold-weather warm-up threshold between -10 and 30 C.');
      return;
    }

    setValidationError(null);
    const resolvedFocusMode = goals.includes('Full-Body Conditioning')
      ? 'full_body'
      : goals.every((g) => g.includes('Posture'))
      ? 'posture'
      : 'full_body';

    await completeOnboarding({
      target_duration_minutes: Math.round(parsedDuration),
      days_per_week: Math.round(parsedDays),
      preferred_time_window: timeWindow.trim(),
      goals,
      floor_space_footprint: floorSpace.trim(),
      equipment: equipment.trim(),
      cold_temp_threshold_c: parsedThreshold,
      llm_provider: llmProvider,
      focus_mode: resolvedFocusMode,
      api_base_url: apiUrl.trim(),
      use_seed_template: useSeedTemplate,
      seed_day_number: 1,
    });
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Compact Studio Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.brandGroup}>
          <View style={styles.brandMark}>
            <Text style={styles.brandGlyph}>↕</Text>
          </View>
          <View>
            <Text style={styles.brandTitle}>MattePosture</Text>
            <Text style={styles.freshNote}>Fresh start · no pre-loaded plan</Text>
          </View>
        </View>
        <View style={styles.pillRow}>
          <View style={styles.sagePill}>
            <Text style={styles.sagePillText}>
              {apiBaseUrl ? 'API LINKED' : 'OFFLINE READY'}
            </Text>
          </View>
        </View>
      </View>

      {/* Editorial Asymmetric Hero Card */}
      <View style={styles.card}>
        <View style={styles.heroRow}>
          <View style={styles.heroCopy}>
            <Text style={styles.kicker}>CALM MOVEMENT STUDIO</Text>
            <Text style={styles.heroTitle}>Configure Your Full-Body Routine</Text>
            <Text style={styles.heroSubtitle}>
              Balanced lower-body, upper-body, core, and cooldown blocks in tight floor space—with optional posture form checks.
            </Text>
            <View style={styles.heroTags}>
              <View style={styles.metaTag}>
                <Text style={styles.metaTagText}>Full-Body · No Gear</Text>
              </View>
              <View style={styles.metaTag}>
                <Text style={styles.metaTagText}>Zero Impact</Text>
              </View>
            </View>
          </View>
          <View style={styles.heroPhotoFrame}>
            {!photoFailed ? (
              <Image
                source={{
                  uri: 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=600&q=80',
                }}
                style={styles.heroPhoto}
                resizeMode="cover"
                onError={() => setPhotoFailed(true)}
              />
            ) : (
              <View style={styles.heroFallback}>
                <Text style={styles.heroFallbackText}>Warm Indoor Space</Text>
              </View>
            )}
            <View style={styles.heroCaptionBar}>
              <Text style={styles.heroCaption}>Full-Body · Calm Tempo</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Card 1: Schedule & Window */}
      <View style={styles.card}>
        <Text style={styles.kicker}>01 · SCHEDULE &amp; WINDOW</Text>
        <Text style={styles.cardTitle}>Daily Cadence</Text>

        <Text style={styles.label}>TARGET SESSION DURATION (10–40 MIN)</Text>
        <View style={styles.inputWrap}>
          <TextInput
            value={durationText}
            onChangeText={setDurationText}
            placeholder="e.g. 35"
            placeholderTextColor={EDITORIAL.inkMuted}
            keyboardType="numeric"
            style={[styles.input, styles.tabular]}
          />
          <Text style={styles.unitSuffix}>min</Text>
        </View>

        <Text style={styles.label}>DAYS PER WEEK (1–7)</Text>
        <View style={styles.inputWrap}>
          <TextInput
            value={daysText}
            onChangeText={setDaysText}
            placeholder="e.g. 5"
            placeholderTextColor={EDITORIAL.inkMuted}
            keyboardType="numeric"
            style={[styles.input, styles.tabular]}
          />
          <Text style={styles.unitSuffix}>/wk</Text>
        </View>

        <Text style={styles.label}>PREFERRED TIME WINDOW</Text>
        <View style={styles.inputWrap}>
          <TextInput
            value={timeWindow}
            onChangeText={setTimeWindow}
            placeholder="e.g. 12:30 PM Pre-Bath / Pre-Lunch"
            placeholderTextColor={EDITORIAL.inkMuted}
            style={styles.input}
          />
        </View>
      </View>

      {/* Card 2: Space, Equipment & Cold Threshold */}
      <View style={styles.card}>
        <Text style={styles.kicker}>02 · SPACE, EQUIPMENT &amp; COLD THRESHOLD</Text>
        <Text style={styles.cardTitle}>Environment Constraints</Text>

        <Text style={styles.label}>FLOOR SPACE LIMIT</Text>
        <View style={styles.inputWrap}>
          <TextInput
            value={floorSpace}
            onChangeText={setFloorSpace}
            placeholder="e.g. 2.0m x 1.5m"
            placeholderTextColor={EDITORIAL.inkMuted}
            style={styles.input}
          />
        </View>

        <Text style={styles.label}>EQUIPMENT AVAILABLE</Text>
        <View style={styles.inputWrap}>
          <TextInput
            value={equipment}
            onChangeText={setEquipment}
            placeholder="e.g. None (Floor Mat Only)"
            placeholderTextColor={EDITORIAL.inkMuted}
            style={styles.input}
          />
        </View>

        <Text style={styles.label}>COLD WEATHER WARM-UP THRESHOLD (°C)</Text>
        <View style={styles.inputWrap}>
          <TextInput
            value={coldThresholdText}
            onChangeText={setColdThresholdText}
            placeholder="e.g. 16 or 18"
            placeholderTextColor={EDITORIAL.inkMuted}
            keyboardType="numeric"
            style={[styles.input, styles.tabular]}
          />
          <Text style={styles.unitSuffix}>°C</Text>
        </View>
      </View>

      {/* Card 3: Goals, Provider & Optional 7-Day Template Preview */}
      <View style={styles.card}>
        <Text style={styles.kicker}>03 · INTENT &amp; ADAPTATION</Text>
        <Text style={styles.cardTitle}>Focus Goals &amp; Engine</Text>

        <Text style={styles.label}>GOALS (SELECT ONE OR MORE)</Text>
        <View style={styles.chipWrap}>
          {GOAL_OPTIONS.map((goal) => {
            const active = goals.includes(goal.label);
            return (
              <Pressable
                key={goal.label}
                onPress={() => toggleGoal(goal.label)}
                style={[styles.chip, active && styles.chipActiveBronze]}
              >
                <Text style={[styles.chipGlyph, active && styles.chipGlyphActive]}>
                  {goal.glyph}
                </Text>
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {goal.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>API ENDPOINT (OPTIONAL — LEAVE BLANK FOR OFFLINE-FIRST)</Text>
        <View style={styles.inputWrap}>
          <TextInput
            value={apiUrl}
            onChangeText={setApiUrl}
            placeholder="e.g. http://192.168.1.42:8000"
            placeholderTextColor={EDITORIAL.inkMuted}
            autoCapitalize="none"
            style={styles.input}
          />
        </View>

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
                <Text style={[styles.chipText, active && styles.chipSageText]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {validationError ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{validationError}</Text>
          </View>
        ) : null}

        <Pressable
          onPress={() => handleStart(false)}
          disabled={loading}
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryText}>Create Custom Baseline Plan</Text>
        </Pressable>

        <View style={styles.templatePreviewBox}>
          <View style={styles.templateHeader}>
            <Text style={styles.templateLabel}>OPTIONAL 7-DAY FULL-BODY TEMPLATE</Text>
            <Text style={styles.templateMeta}>Zero Impact</Text>
          </View>
          <View style={styles.templateStrip}>
            {TEMPLATE_PREVIEW_DAYS.map((d) => (
              <View key={d.day} style={styles.tplDayPill}>
                <Text style={styles.tplDayCode}>{d.day}</Text>
                <Text style={styles.tplDayFocus} numberOfLines={1}>
                  {d.focus}
                </Text>
              </View>
            ))}
          </View>
          <Pressable
            onPress={() => handleStart(true)}
            disabled={loading}
            style={styles.secondaryBtn}
          >
            <Text style={styles.secondaryText}>Apply Optional 7-Day Full-Body Template</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: EDITORIAL.linen },
  content: { padding: SPACING.md, paddingBottom: 44 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: EDITORIAL.ivory,
    borderWidth: 1,
    borderColor: EDITORIAL.border,
    borderRadius: RADII.lg,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: SPACING.md,
    shadowColor: EDITORIAL.shadowInk,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 2,
  },
  brandGroup: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  brandMark: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: EDITORIAL.bronzeSoft,
    borderWidth: 1,
    borderColor: EDITORIAL.borderBronze,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandGlyph: { fontSize: 13, fontWeight: '700', color: EDITORIAL.bronze },
  brandTitle: {
    fontFamily: SERIF_FAMILY,
    fontSize: 17,
    fontWeight: '600',
    color: EDITORIAL.ink,
  },
  freshNote: { fontSize: 11, color: EDITORIAL.inkSecondary },
  pillRow: { flexDirection: 'row', gap: 6 },
  sagePill: {
    backgroundColor: EDITORIAL.sageSoft,
    borderWidth: 1,
    borderColor: EDITORIAL.borderSage,
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  sagePillText: { fontSize: 10, fontWeight: '700', color: EDITORIAL.sage, letterSpacing: 0.6 },
  card: {
    backgroundColor: EDITORIAL.ivory,
    borderWidth: 1,
    borderColor: EDITORIAL.border,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    shadowColor: EDITORIAL.shadowInk,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 14,
    elevation: 2,
  },
  heroRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  heroCopy: { flex: 1.2 },
  kicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: EDITORIAL.bronze,
    marginBottom: 4,
  },
  heroTitle: {
    fontFamily: SERIF_FAMILY,
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 27,
    color: EDITORIAL.ink,
    marginBottom: 6,
  },
  heroSubtitle: { fontSize: 12, lineHeight: 18, color: EDITORIAL.inkSecondary },
  heroTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  metaTag: {
    backgroundColor: EDITORIAL.recessed,
    borderWidth: 1,
    borderColor: EDITORIAL.border,
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  metaTagText: { fontSize: 10, fontWeight: '600', color: EDITORIAL.inkSecondary },
  heroPhotoFrame: {
    flex: 0.9,
    height: 140,
    borderRadius: RADII.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: EDITORIAL.border,
    backgroundColor: EDITORIAL.recessed,
  },
  heroPhoto: { width: '100%', height: '100%' },
  heroFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: EDITORIAL.recessed,
    padding: 8,
  },
  heroFallbackText: {
    fontSize: 11,
    fontWeight: '600',
    color: EDITORIAL.inkSecondary,
    textAlign: 'center',
  },
  heroCaptionBar: {
    position: 'absolute',
    left: 6,
    right: 6,
    bottom: 6,
    backgroundColor: EDITORIAL.scrimWarm,
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignItems: 'center',
  },
  heroCaption: { fontSize: 9, fontWeight: '700', color: EDITORIAL.ink },
  cardTitle: {
    fontFamily: SERIF_FAMILY,
    fontSize: 17,
    fontWeight: '600',
    color: EDITORIAL.ink,
    marginBottom: 4,
  },
  label: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: EDITORIAL.inkSecondary,
    marginTop: 11,
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: EDITORIAL.recessed,
    borderWidth: 1,
    borderColor: EDITORIAL.border,
    borderRadius: RADII.sm,
  },
  input: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: EDITORIAL.ink,
    fontSize: 14,
  },
  tabular: { fontVariant: ['tabular-nums'] },
  unitSuffix: {
    paddingRight: 12,
    fontSize: 12,
    fontWeight: '600',
    color: EDITORIAL.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: EDITORIAL.recessed,
    borderWidth: 1,
    borderColor: EDITORIAL.border,
  },
  chipActiveBronze: {
    borderColor: EDITORIAL.bronze,
    backgroundColor: EDITORIAL.bronzeSoft,
  },
  chipActiveSage: {
    borderColor: EDITORIAL.sage,
    backgroundColor: EDITORIAL.sageSoft,
  },
  chipGlyph: { fontSize: 12, color: EDITORIAL.inkSecondary },
  chipGlyphActive: { color: EDITORIAL.bronze },
  chipText: { fontSize: 12, fontWeight: '600', color: EDITORIAL.ink },
  chipTextActive: { color: EDITORIAL.bronze },
  chipSageText: { color: EDITORIAL.sage },
  errorBanner: {
    backgroundColor: EDITORIAL.terracottaSoft,
    borderWidth: 1,
    borderColor: EDITORIAL.terracotta,
    borderRadius: RADII.sm,
    padding: 10,
    marginTop: 12,
  },
  errorText: { fontSize: 12, fontWeight: '600', color: EDITORIAL.terracotta },
  primaryBtn: {
    backgroundColor: EDITORIAL.bronze,
    borderRadius: RADII.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 14,
  },
  primaryText: { color: EDITORIAL.ivory, fontSize: 14, fontWeight: '700' },
  templatePreviewBox: {
    marginTop: 14,
    backgroundColor: EDITORIAL.recessed,
    borderWidth: 1,
    borderColor: EDITORIAL.border,
    borderRadius: RADII.md,
    padding: 12,
  },
  templateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  templateLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8, color: EDITORIAL.sage },
  templateMeta: { fontSize: 10, color: EDITORIAL.inkMuted },
  templateStrip: { flexDirection: 'row', gap: 4, marginBottom: 10 },
  tplDayPill: {
    flex: 1,
    backgroundColor: EDITORIAL.ivory,
    borderWidth: 1,
    borderColor: EDITORIAL.border,
    borderRadius: 6,
    paddingVertical: 5,
    paddingHorizontal: 2,
    alignItems: 'center',
  },
  tplDayCode: { fontSize: 9, fontWeight: '700', color: EDITORIAL.bronze, fontVariant: ['tabular-nums'] },
  tplDayFocus: { fontSize: 8, color: EDITORIAL.inkSecondary },
  secondaryBtn: {
    backgroundColor: EDITORIAL.sageSoft,
    borderWidth: 1,
    borderColor: EDITORIAL.borderSage,
    borderRadius: RADII.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryText: { color: EDITORIAL.sage, fontSize: 13, fontWeight: '700' },
});
