import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { FeedbackModal } from '../components/FeedbackModal';
import { buildCustomDayPlanFromProfile } from '../data/seedPlan';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { TodayPlanScreen } from '../screens/TodayPlanScreen';
import * as storeModule from '../store/workoutStore';
import { UserOnboardingInput } from '../types/workout';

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

    // Submitting blank form must show explicit duration error
    fireEvent.press(screen.getByText('Create Custom Baseline Plan'));
    expect(
      screen.getByText('Enter a target session duration between 10 and 40 minutes.')
    ).toBeTruthy();
    expect(completeOnboarding).not.toHaveBeenCalled();

    // Fill user inputs cleanly
    fireEvent.changeText(screen.getByPlaceholderText('e.g. 35'), '35');
    fireEvent.changeText(screen.getByPlaceholderText('e.g. 5'), '4');
    fireEvent.changeText(
      screen.getByPlaceholderText('e.g. 12:30 PM Pre-Bath / Pre-Lunch'),
      '12:30 PM Pre-Bath / Pre-Lunch'
    );
    fireEvent.press(screen.getByText('Posture Alignment'));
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
