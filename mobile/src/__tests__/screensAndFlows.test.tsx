import React from 'react';
import { Text, Pressable } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockStoreMap = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockStoreMap.get(key) ?? null),
    setItem: jest.fn(async (key: string, val: string) => {
      mockStoreMap.set(key, val);
    }),
    removeItem: jest.fn(async (key: string) => {
      mockStoreMap.delete(key);
    }),
    multiRemove: jest.fn(async (keys: string[]) => {
      keys.forEach((k) => mockStoreMap.delete(k));
    }),
  },
}));

import * as apiClient from '../api/client';
import { FeedbackModal } from '../components/FeedbackModal';
import { buildCustomDayPlanFromProfile } from '../data/seedPlan';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { TodayPlanScreen } from '../screens/TodayPlanScreen';
import * as storeModule from '../store/workoutStore';
import { UserOnboardingInput } from '../types/workout';

afterEach(() => {
  jest.restoreAllMocks();
});

jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(),
}));

const SAMPLE_PROFILE: UserOnboardingInput = {
  target_duration_minutes: 35,
  days_per_week: 5,
  preferred_time_window: '12:30 PM Pre-Bath / Pre-Lunch',
  goals: ['Posture Alignment'],
  floor_space_footprint: '2.0m x 1.5m',
  equipment: 'None',
  cold_temp_threshold_c: 16,
  llm_provider: 'none',
  api_base_url: '',
  use_seed_template: false,
};

describe('OnboardingScreen validation & fresh-start submission', () => {
  test('blocks empty form with explicit validation message and submits when filled', async () => {
    const completeOnboarding = jest.fn(async () => undefined);
    jest.spyOn(storeModule, 'useWorkoutStore').mockReturnValue({
      hydrated: true,
      onboardingCompleted: false,
      userProfile: null,
      currentPlan: null,
      editedPlansByDay: {},
      nextDayResult: null,
      lastFeedback: null,
      history: storeModule.EMPTY_HISTORY,
      offlineMode: true,
      loading: false,
      apiBaseUrl: '',
      lastSyncNote: null,
      syncQueue: [],
      syncStatus: 'idle',
      activeBadges: [],
      completeOnboarding,
      applyOptionalTemplate: jest.fn(),
      switchDay: jest.fn(),
      updateExerciseInPlan: jest.fn(),
      refreshFromServer: jest.fn(),
      flushOfflineQueue: jest.fn(),
      submitFeedbackAndMutate: jest.fn(),
      applyNextDayAsToday: jest.fn(),
      resetWorkspace: jest.fn(),
    });

    const screen = render(<OnboardingScreen />);

    expect(screen.getByText('Configure Your Full-Body Routine')).toBeTruthy();

    // Submitting blank form must show explicit duration error
    fireEvent.press(screen.getByText('Create Custom Baseline Plan'));
    expect(
      screen.getByText('Enter a target session duration between 10 and 40 minutes.')
    ).toBeTruthy();
    expect(completeOnboarding).not.toHaveBeenCalled();

    // Fill user inputs cleanly with Full-Body Conditioning goal
    fireEvent.changeText(screen.getByPlaceholderText('e.g. 35'), '35');
    fireEvent.changeText(screen.getByPlaceholderText('e.g. 5'), '4');
    fireEvent.changeText(
      screen.getByPlaceholderText('e.g. 12:30 PM Pre-Bath / Pre-Lunch'),
      '12:30 PM Pre-Bath / Pre-Lunch'
    );
    fireEvent.press(screen.getByText('Full-Body Conditioning'));
    fireEvent.changeText(screen.getByPlaceholderText('e.g. 2.0m x 1.5m'), '2.0m x 1.5m');
    fireEvent.changeText(
      screen.getByPlaceholderText('e.g. None (Floor Mat Only)'),
      'None'
    );
    fireEvent.changeText(screen.getByPlaceholderText('e.g. 16 or 18'), '18');

    fireEvent.press(screen.getByText('Create Custom Baseline Plan'));
    await waitFor(() => {
      expect(completeOnboarding).toHaveBeenCalledWith(
        expect.objectContaining({
          target_duration_minutes: 35,
          days_per_week: 4,
          cold_temp_threshold_c: 18,
          focus_mode: 'full_body',
          goals: ['Full-Body Conditioning'],
          use_seed_template: false,
        })
      );
    });
  });
});

describe('FeedbackModal zero-defaults enforcement', () => {
  test('requires explicit RPE and completion selection before submitting', async () => {
    const plan = buildCustomDayPlanFromProfile(SAMPLE_PROFILE);
    const onSubmit = jest.fn(async () => undefined);
    const onClose = jest.fn();

    const modal = render(
      <FeedbackModal
        visible
        plan={plan}
        activeBadges={[
          { label: 'Carried Forward', active: false, reason: '', affected_items: [] },
          { label: 'Post-Workout Swapped', active: false, reason: '', affected_items: [] },
          { label: 'Warm-Up Extended', active: false, reason: '', affected_items: [] },
        ]}
        onClose={onClose}
        onSubmit={onSubmit}
      />
    );

    // Must reject submission when RPE and completionRatio are unselected
    fireEvent.press(modal.getByText('Generate Next-Day Diff'));
    expect(
      modal.getByText(
        'Select both your Stamina RPE (1-5) and Completion Ratio before submitting.'
      )
    ).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();

    // Select Hip Girdle, RPE 4, 85%, and submit
    fireEvent.press(modal.getByText('Hip Girdle'));
    fireEvent.press(modal.getByText('RPE 4'));
    fireEvent.press(modal.getByText('85%'));
    fireEvent.press(modal.getByText('Generate Next-Day Diff'));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          post_muscle_flags: ['hip_girdle'],
          stamina_rpe: 4,
          completion_ratio: 0.85,
          bath_taken: false,
        })
      );
    });
  });
});

describe('TodayPlanScreen multi-day switching, exercise editing, reset & queue flush', () => {
  test('renders diff badges, triggers switchDay, edit validation, flushOfflineQueue, and resetWorkspace', () => {
    const plan = buildCustomDayPlanFromProfile(SAMPLE_PROFILE);
    const switchDay = jest.fn(async () => undefined);
    const flushOfflineQueue = jest.fn(async () => 1);
    const resetWorkspace = jest.fn(async () => undefined);
    const updateExerciseInPlan = jest.fn(() => null);

    jest.spyOn(storeModule, 'useWorkoutStore').mockReturnValue({
      hydrated: true,
      onboardingCompleted: true,
      userProfile: SAMPLE_PROFILE,
      currentPlan: plan,
      editedPlansByDay: {},
      nextDayResult: null,
      lastFeedback: null,
      history: storeModule.EMPTY_HISTORY,
      offlineMode: true,
      loading: false,
      apiBaseUrl: '',
      lastSyncNote: '1 queued item pending',
      syncQueue: [
        {
          idempotencyKey: 'k1',
          sessionId: 's1',
          dayNumber: 1,
          targetDayNumber: 2,
          feedback: {
            missed_exercises: [],
            post_muscle_flags: [],
            stamina_rpe: 3,
            completion_ratio: 1,
            bath_taken: false,
          },
          queuedAt: '2026-12-22T08:00:00Z',
          attempts: 0,
        },
      ],
      syncStatus: 'offline_queued',
      activeBadges: [
        { label: 'Carried Forward', active: false, reason: '', affected_items: [] },
        { label: 'Post-Workout Swapped', active: false, reason: '', affected_items: [] },
        { label: 'Warm-Up Extended', active: false, reason: '', affected_items: [] },
      ],
      completeOnboarding: jest.fn(),
      applyOptionalTemplate: jest.fn(),
      switchDay,
      updateExerciseInPlan,
      refreshFromServer: jest.fn(),
      flushOfflineQueue,
      submitFeedbackAndMutate: jest.fn(),
      applyNextDayAsToday: jest.fn(),
      resetWorkspace,
    });

    const screen = render(
      <TodayPlanScreen onStartPlayer={jest.fn()} onOpenDiff={jest.fn()} />
    );

    // Explicit diff badges visible on TodayPlanScreen
    expect(screen.getByText('Carried Forward')).toBeTruthy();
    expect(screen.getByText('Post-Workout Swapped')).toBeTruthy();
    expect(screen.getByText('Warm-Up Extended')).toBeTruthy();

    // Multi-day switch
    fireEvent.press(screen.getByText('D3'));
    expect(switchDay).toHaveBeenCalledWith(3);

    // Offline sync queue flush
    fireEvent.press(screen.getByText('Flush Queue (1)'));
    expect(flushOfflineQueue).toHaveBeenCalled();

    // Per-exercise edit modal
    const editButtons = screen.getAllByText('Edit');
    fireEvent.press(editButtons[0]);
    fireEvent.press(screen.getByText('Save Change'));
    expect(updateExerciseInPlan).toHaveBeenCalled();

    // Reset / Start Fresh
    fireEvent.press(screen.getByText('Reset / Start Fresh'));
    expect(resetWorkspace).toHaveBeenCalled();
  });
});

describe('WorkoutProvider local edit persistence across reload and sync', () => {
  test('preserves updateExerciseInPlan edits across refreshFromServer and provider remount', async () => {
    mockStoreMap.clear();
    const initialPlan = buildCustomDayPlanFromProfile({
      ...SAMPLE_PROFILE,
      use_seed_template: true,
      api_base_url: 'http://localhost:8000',
    });
    jest.spyOn(apiClient, 'checkApiHealth').mockResolvedValue(true);
    jest.spyOn(apiClient, 'getApiBaseUrl').mockReturnValue('http://localhost:8000');
    jest.spyOn(apiClient, 'fetchSeedDayFromApi').mockResolvedValue(initialPlan);
    jest.spyOn(apiClient, 'fetchSessionHistoryFromApi').mockResolvedValue(
      storeModule.EMPTY_HISTORY
    );

    mockStoreMap.set(
      storeModule.STORAGE_KEY,
      JSON.stringify({
        onboardingCompleted: true,
        userProfile: {
          ...SAMPLE_PROFILE,
          use_seed_template: true,
          api_base_url: 'http://localhost:8000',
        },
        currentPlan: initialPlan,
        editedPlansByDay: {},
        nextDayResult: null,
        lastFeedback: null,
        history: storeModule.EMPTY_HISTORY,
        offlineMode: false,
      })
    );

    const Harness: React.FC = () => {
      const store = storeModule.useWorkoutStore();
      if (!store.hydrated || !store.currentPlan) return <Text>Loading</Text>;
      const ex = store.currentPlan.main_workout.exercises[0];
      return (
        <>
          <Text>{ex.name}</Text>
          <Pressable
            onPress={() =>
              store.updateExerciseInPlan('main', ex.exercise_id, {
                name: 'Edited Deep Squat Hold',
                duration_sec: 150,
                reps: 12,
              })
            }
          >
            <Text>ApplyLocalEdit</Text>
          </Pressable>
          <Pressable onPress={() => store.refreshFromServer(1)}>
            <Text>SyncNow</Text>
          </Pressable>
        </>
      );
    };

    const firstRender = render(
      <storeModule.WorkoutProvider>
        <Harness />
      </storeModule.WorkoutProvider>
    );

    await waitFor(() =>
      expect(firstRender.getByText('Tempo Squat & Glute Bridge Combo')).toBeTruthy()
    );

    fireEvent.press(firstRender.getByText('ApplyLocalEdit'));
    await waitFor(() =>
      expect(firstRender.getByText('Edited Deep Squat Hold')).toBeTruthy()
    );

    // Syncing Day 1 from server must NOT overwrite local edited plan
    fireEvent.press(firstRender.getByText('SyncNow'));
    await waitFor(() =>
      expect(apiClient.fetchSessionHistoryFromApi).toHaveBeenCalled()
    );
    expect(firstRender.getByText('Edited Deep Squat Hold')).toBeTruthy();

    firstRender.unmount();

    // Remounting WorkoutProvider simulates app reload from AsyncStorage
    const secondRender = render(
      <storeModule.WorkoutProvider>
        <Harness />
      </storeModule.WorkoutProvider>
    );
    await waitFor(() =>
      expect(secondRender.getByText('Edited Deep Squat Hold')).toBeTruthy()
    );
  });
});
