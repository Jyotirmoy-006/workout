const mockStorage = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockStorage.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      mockStorage.set(key, value);
    }),
    removeItem: jest.fn(async (key: string) => {
      mockStorage.delete(key);
    }),
    multiRemove: jest.fn(async (keys: string[]) => {
      keys.forEach((k) => mockStorage.delete(k));
    }),
  },
}));

import {
  buildCustomDayPlanFromProfile,
  buildOfflineNextDayMutation,
  buildOptionalTemplateDay1,
} from '../data/seedPlan';
import {
  clearSyncQueue,
  enqueueFeedbackItem,
  flushSyncQueue,
  loadSyncQueue,
} from '../store/syncQueue';
import { NextDayPlanResponse, UserOnboardingInput } from '../types/workout';

const CUSTOM_PROFILE: UserOnboardingInput = {
  target_duration_minutes: 35,
  days_per_week: 5,
  preferred_time_window: '12:30 PM Pre-Bath / Pre-Lunch',
  goals: ['Full-Body Conditioning', 'Winter Mobility'],
  floor_space_footprint: '2.0m x 1.5m',
  equipment: 'None (Mat Only)',
  cold_temp_threshold_c: 16,
  llm_provider: 'none',
  focus_mode: 'full_body',
  api_base_url: '',
  use_seed_template: false,
};

describe('Offline mutation engine & fresh-start builders', () => {
  test('builds balanced full_body custom plan without seed template and applies optional template on demand', () => {
    const custom = buildCustomDayPlanFromProfile(CUSTOM_PROFILE);
    expect(custom.focus_mode).toBe('full_body');
    expect(custom.schedule_window).toBe('12:30 PM Pre-Bath / Pre-Lunch');
    expect(custom.floor_space_footprint).toBe('2.0m x 1.5m');
    expect(custom.total_duration_minutes).toBeLessThanOrEqual(35);
    expect(custom.main_workout.exercises.map((e) => e.body_split)).toEqual([
      'lower_body',
      'upper_body',
      'core',
    ]);
    expect(
      custom.post_workout_block.decompression_exercises.every(
        (e) => e.body_split === 'cooldown'
      )
    ).toBe(true);

    const template = buildOptionalTemplateDay1(CUSTOM_PROFILE);
    expect(template.title).toBe('Thoracic Reset & Posterior Chain Primer');
    expect(template.main_workout.exercises.length).toBe(4);
  });

  test('buildOfflineNextDayMutation carries forward <=2 moves at 70-80% and injects hip_girdle relief', () => {
    const baseline = buildOptionalTemplateDay1(CUSTOM_PROFILE);
    const mutated = buildOfflineNextDayMutation(
      baseline,
      {
        missed_exercises: [
          {
            exercise_id: 'd1-bird-dog',
            name: 'Controlled Quadruped Bird-Dog',
            reason: 'too_stiff',
            target_region: 'lower_back',
            original_duration_sec: 360,
            original_reps: 10,
          },
          {
            exercise_id: 'd1-wall-angel',
            name: 'Floor Angel Thoracic Reach',
            reason: 'time_ran_out',
            target_region: 'shoulders',
            original_duration_sec: 300,
            original_reps: 10,
          },
          {
            exercise_id: 'd1-box-squat',
            name: 'Tempo Bodyweight Squat Hold',
            reason: 'space_issue',
            target_region: 'hip_girdle',
            original_duration_sec: 300,
            original_reps: 10,
          },
        ],
        post_muscle_flags: ['hip_girdle'],
        stamina_rpe: 4,
        completion_ratio: 0.72,
        bath_taken: true,
        ambient_temp_c: 12,
      },
      CUSTOM_PROFILE
    );

    const carried = mutated.mutated_plan.main_workout.exercises.filter(
      (e) => e.diff_badge === 'Carried Forward'
    );
    expect(carried).toHaveLength(2);
    carried.forEach((ex) => {
      expect(ex.scale_ratio).toBeGreaterThanOrEqual(0.7);
      expect(ex.scale_ratio).toBeLessThanOrEqual(0.8);
    });

    const reliefNames =
      mutated.mutated_plan.post_workout_block.targeted_relief_exercises.map(
        (e) => e.name
      );
    expect(reliefNames).toEqual([
      'Kneeling Hip Flexor Hold',
      'Figure-Four Hip Unwind',
      'Slow Bridge Mobility',
    ]);
    expect(mutated.mutated_plan.warmup_block.extended).toBe(true);
    expect(mutated.mutated_plan.total_duration_minutes).toBeLessThanOrEqual(35);
  });

  test('buildOfflineNextDayMutation blends multiple post_muscle_flags within 5-7 min', () => {
    const baseline = buildCustomDayPlanFromProfile(CUSTOM_PROFILE);
    const mutated = buildOfflineNextDayMutation(
      baseline,
      {
        missed_exercises: [],
        post_muscle_flags: ['hip_girdle', 'lower_back', 'shoulders'],
        stamina_rpe: 3,
        completion_ratio: 0.9,
        bath_taken: false,
      },
      CUSTOM_PROFILE
    );

    const relief = mutated.mutated_plan.post_workout_block.targeted_relief_exercises;
    const regions = new Set(relief.map((e) => e.target_region));
    expect(regions.has('hip_girdle')).toBe(true);
    expect(regions.has('lower_back')).toBe(true);
    expect(regions.has('shoulders')).toBe(true);
    const reliefSec =
      mutated.mutated_plan.post_workout_block.targeted_relief_duration_sec;
    expect(reliefSec).toBeGreaterThanOrEqual(300);
    expect(reliefSec).toBeLessThanOrEqual(420);
    expect(mutated.mutated_plan.total_duration_minutes).toBeLessThanOrEqual(35);
  });
});

describe('Offline-to-online sync queue', () => {
  beforeEach(() => {
    mockStorage.clear();
  });

  test('enqueues idempotently, skips flush when unhealthy, and flushes FIFO when healthy', async () => {
    const item = {
      idempotencyKey: 'idem-session-1',
      sessionId: 'session-1',
      dayNumber: 1,
      targetDayNumber: 2,
      feedback: {
        missed_exercises: [],
        post_muscle_flags: ['hip_girdle' as const],
        stamina_rpe: 3,
        completion_ratio: 0.9,
        bath_taken: true,
      },
      queuedAt: '2026-12-22T08:00:00.000Z',
      attempts: 0,
    };

    await enqueueFeedbackItem(item);
    await enqueueFeedbackItem(item); // duplicate idempotencyKey ignored
    expect(await loadSyncQueue()).toHaveLength(1);

    const unhealthyFlush = await flushSyncQueue({
      checkHealth: async () => false,
      submitItem: async () => {
        throw new Error('Should not run');
      },
    });
    expect(unhealthyFlush.healthy).toBe(false);
    expect(unhealthyFlush.flushedCount).toBe(0);
    expect(unhealthyFlush.remainingQueue).toHaveLength(1);

    const fakeResponse = buildOfflineNextDayMutation(
      buildCustomDayPlanFromProfile(CUSTOM_PROFILE),
      item.feedback,
      CUSTOM_PROFILE
    );
    const healthyFlush = await flushSyncQueue({
      checkHealth: async () => true,
      submitItem: async (): Promise<NextDayPlanResponse> => fakeResponse,
    });
    expect(healthyFlush.healthy).toBe(true);
    expect(healthyFlush.flushedCount).toBe(1);
    expect(healthyFlush.remainingQueue).toHaveLength(0);
    expect(await loadSyncQueue()).toHaveLength(0);

    await enqueueFeedbackItem(item);
    await clearSyncQueue();
    expect(await loadSyncQueue()).toHaveLength(0);
  });
});
