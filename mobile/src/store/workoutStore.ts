import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  ApiHttpError,
  applyTemplateOnApi,
  checkApiHealth,
  fetchSeedDayFromApi,
  fetchSessionHistoryFromApi,
  getApiBaseUrl,
  postFeedbackAndMutateNextDay,
  resetWorkspaceOnApi,
  setRuntimeApiBaseUrl,
  setupProfileOnApi,
} from '../api/client';
import {
  buildCustomDayPlanFromProfile,
  buildOfflineNextDayMutation,
  buildOptionalTemplateDay,
  buildOptionalTemplateDay1,
} from '../data/seedPlan';
import {
  clearSyncQueue,
  enqueueFeedbackItem,
  flushSyncQueue,
  loadSyncQueue,
} from './syncQueue';
import {
  DayPlan,
  DiffBadgeInfo,
  MuscleFlag,
  NextDayPlanResponse,
  QueuedFeedbackItem,
  RegionCount,
  SessionFeedbackInput,
  SessionHistoryEntry,
  SessionHistoryResponse,
  SyncStatus,
  UserOnboardingInput,
} from '../types/workout';

export const STORAGE_KEY = 'matteposture_offline_state_v2';
export const LEGACY_STORAGE_KEY = 'matteposture_offline_state_v1';

export const EMPTY_HISTORY: SessionHistoryResponse = {
  total_sessions: 0,
  total_mutated_plans: 0,
  bath_taken_rate: 0,
  avg_stamina_rpe: null,
  top_flagged_regions: [],
  items: [],
};

interface PersistedState {
  onboardingCompleted: boolean;
  userProfile: UserOnboardingInput | null;
  currentPlan: DayPlan | null;
  editedPlansByDay?: Record<number, DayPlan>;
  nextDayResult: NextDayPlanResponse | null;
  lastFeedback: SessionFeedbackInput | null;
  history: SessionHistoryResponse;
  offlineMode: boolean;
}

export interface ExercisePatchInput {
  name: string;
  duration_sec: number;
  reps?: number | null;
}

const BANNED_IMPACT_WORDS = ['run', 'running', 'jog', 'jump', 'jumping', 'burpee', 'plyo', 'hop'];

interface WorkoutContextValue extends PersistedState {
  hydrated: boolean;
  loading: boolean;
  apiBaseUrl: string;
  lastSyncNote: string | null;
  syncQueue: QueuedFeedbackItem[];
  syncStatus: SyncStatus;
  activeBadges: DiffBadgeInfo[];
  completeOnboarding: (profile: UserOnboardingInput) => Promise<void>;
  applyOptionalTemplate: (dayNumber?: number) => Promise<void>;
  switchDay: (dayNumber: number) => Promise<void>;
  updateExerciseInPlan: (
    block: 'warmup' | 'main',
    exerciseId: string,
    patch: ExercisePatchInput
  ) => string | null;
  refreshFromServer: (dayNumber?: number) => Promise<void>;
  flushOfflineQueue: () => Promise<number>;
  submitFeedbackAndMutate: (feedback: SessionFeedbackInput) => Promise<NextDayPlanResponse>;
  applyNextDayAsToday: () => void;
  resetWorkspace: () => Promise<void>;
}

const DEFAULT_BADGES: DiffBadgeInfo[] = [
  {
    label: 'Carried Forward',
    active: false,
    reason: 'No prior missed moves carried forward yet.',
    affected_items: [],
  },
  {
    label: 'Post-Workout Swapped',
    active: false,
    reason: 'Mandatory full-body decompression ready; submit muscle flags to inject targeted relief.',
    affected_items: [],
  },
  {
    label: 'Warm-Up Extended',
    active: false,
    reason: 'Standard warm-up active.',
    affected_items: [],
  },
];

function appendOfflineHistoryEntry(
  prev: SessionHistoryResponse,
  sessionId: string,
  dayNumber: number,
  feedback: SessionFeedbackInput,
  result: NextDayPlanResponse
): SessionHistoryResponse {
  const entry: SessionHistoryEntry = {
    session_id: sessionId,
    day_number: dayNumber,
    scheduled_window: result.baseline_plan.schedule_window,
    status: 'completed',
    created_at: new Date().toISOString(),
    stamina_rpe: feedback.stamina_rpe,
    completion_ratio: feedback.completion_ratio,
    bath_taken: feedback.bath_taken,
    post_muscle_flags: feedback.post_muscle_flags,
    missed_count: feedback.missed_exercises.length,
    mutated_plan_id: result.plan_id,
    target_day_number: result.target_day_number,
    mutation_source: result.mutation_source,
    mutated_duration_minutes: result.mutated_plan.total_duration_minutes,
    active_diff_badges: result.diff_badges.filter((b) => b.active).map((b) => b.label),
  };

  const items = [entry, ...prev.items].slice(0, 7);
  const rpes = items.map((i) => i.stamina_rpe).filter((v): v is number => typeof v === 'number');
  const baths = items.map((i) => i.bath_taken).filter((v): v is boolean => typeof v === 'boolean');
  const counts = new Map<MuscleFlag, number>();
  for (const item of items) {
    for (const flag of item.post_muscle_flags) {
      counts.set(flag, (counts.get(flag) ?? 0) + 1);
    }
  }
  const topRegions: RegionCount[] = Array.from(counts.entries())
    .map(([region, count]) => ({ region, count }))
    .sort((a, b) => b.count - a.count);

  return {
    total_sessions: prev.total_sessions + 1,
    total_mutated_plans: prev.total_mutated_plans + 1,
    bath_taken_rate:
      baths.length > 0 ? Number((baths.filter(Boolean).length / baths.length).toFixed(2)) : 0,
    avg_stamina_rpe:
      rpes.length > 0 ? Number((rpes.reduce((s, v) => s + v, 0) / rpes.length).toFixed(2)) : null,
    top_flagged_regions: topRegions,
    items,
  };
}

const WorkoutContext = createContext<WorkoutContextValue | null>(null);

export const WorkoutProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean>(false);
  const [userProfile, setUserProfile] = useState<UserOnboardingInput | null>(null);
  const [currentPlan, setCurrentPlan] = useState<DayPlan | null>(null);
  const [editedPlansByDay, setEditedPlansByDay] = useState<Record<number, DayPlan>>({});
  const [nextDayResult, setNextDayResult] = useState<NextDayPlanResponse | null>(null);
  const [lastFeedback, setLastFeedback] = useState<SessionFeedbackInput | null>(null);
  const [history, setHistory] = useState<SessionHistoryResponse>(EMPTY_HISTORY);
  const [offlineMode, setOfflineMode] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [lastSyncNote, setLastSyncNote] = useState<string | null>(null);
  const [syncQueue, setSyncQueue] = useState<QueuedFeedbackItem[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');

  const persist = useCallback(async (nextState: PersistedState) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }, []);

  const runQueueFlush = useCallback(
    async (
      planSnapshot: DayPlan | null,
      profileSnapshot: UserOnboardingInput | null,
      lastFbSnapshot: SessionFeedbackInput | null,
      historySnapshot: SessionHistoryResponse,
      nextResultSnapshot: NextDayPlanResponse | null,
      editedSnapshot: Record<number, DayPlan>
    ): Promise<number> => {
      const existingQueue = await loadSyncQueue();
      setSyncQueue(existingQueue);
      if (existingQueue.length === 0) return 0;

      setSyncStatus('syncing');
      const flushResult = await flushSyncQueue({
        checkHealth: checkApiHealth,
        submitItem: (item) =>
          postFeedbackAndMutateNextDay(
            item.sessionId,
            item.dayNumber,
            item.feedback,
            item.idempotencyKey
          ),
      });

      setSyncQueue(flushResult.remainingQueue);
      if (!flushResult.healthy) {
        setSyncStatus('offline_queued');
        setOfflineMode(true);
        return 0;
      }

      if (flushResult.flushedCount > 0) {
        const refreshedHistory = await fetchSessionHistoryFromApi(7).catch(() => historySnapshot);
        const updatedNext = flushResult.latestResult ?? nextResultSnapshot;
        setHistory(refreshedHistory);
        if (flushResult.latestResult) {
          setNextDayResult(flushResult.latestResult);
        }
        setOfflineMode(false);
        setSyncStatus(flushResult.remainingQueue.length === 0 ? 'synced' : 'offline_queued');
        setLastSyncNote(
          `Flushed ${flushResult.flushedCount} queued feedback item(s) to ${getApiBaseUrl()}.`
        );
        await persist({
          onboardingCompleted: Boolean(profileSnapshot && planSnapshot),
          userProfile: profileSnapshot,
          currentPlan: planSnapshot,
          editedPlansByDay: editedSnapshot,
          nextDayResult: updatedNext,
          lastFeedback: lastFbSnapshot,
          history: refreshedHistory,
          offlineMode: false,
        });
      } else {
        setSyncStatus(flushResult.remainingQueue.length === 0 ? 'idle' : 'offline_queued');
      }
      return flushResult.flushedCount;
    },
    [persist]
  );

  useEffect(() => {
    (async () => {
      let restored: PersistedState | null = null;
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          restored = JSON.parse(raw) as PersistedState;
        }
      } catch {
        restored = null;
      }

      const queued = await loadSyncQueue();
      setSyncQueue(queued);

      if (restored?.onboardingCompleted && restored.userProfile && restored.currentPlan) {
        if (restored.userProfile.api_base_url !== undefined) {
          setRuntimeApiBaseUrl(restored.userProfile.api_base_url);
        }
        const restoredEdits = restored.editedPlansByDay ?? {};
        const effectivePlan =
          restoredEdits[restored.currentPlan.day_number] ?? restored.currentPlan;
        setOnboardingCompleted(true);
        setUserProfile(restored.userProfile);
        setEditedPlansByDay(restoredEdits);
        setCurrentPlan(effectivePlan);
        setNextDayResult(restored.nextDayResult ?? null);
        setLastFeedback(restored.lastFeedback ?? null);
        setHistory(restored.history ?? EMPTY_HISTORY);

        const healthy = await checkApiHealth();
        if (healthy) {
          setOfflineMode(false);
          const flushed = await runQueueFlush(
            effectivePlan,
            restored.userProfile,
            restored.lastFeedback ?? null,
            restored.history ?? EMPTY_HISTORY,
            restored.nextDayResult ?? null,
            restoredEdits
          );
          if (flushed === 0) {
            const remoteHistory = await fetchSessionHistoryFromApi(7).catch(
              () => restored?.history ?? EMPTY_HISTORY
            );
            setHistory(remoteHistory);
            setLastSyncNote(`Connected to ${getApiBaseUrl()}`);
          }
        } else {
          setOfflineMode(true);
          setSyncStatus(queued.length > 0 ? 'offline_queued' : 'idle');
          setLastSyncNote(
            getApiBaseUrl()
              ? `Offline cache active (${getApiBaseUrl()} unreachable)`
              : 'Offline-first mode active'
          );
        }
      } else {
        // Strict fresh-start: no pre-populated plan or auto-loaded seed
        setOnboardingCompleted(false);
        setUserProfile(null);
        setEditedPlansByDay({});
        setCurrentPlan(null);
        setNextDayResult(null);
        setHistory(EMPTY_HISTORY);
      }
      setHydrated(true);
    })();
  }, [runQueueFlush]);

  const completeOnboarding = useCallback(
    async (profile: UserOnboardingInput) => {
      setLoading(true);
      setRuntimeApiBaseUrl(profile.api_base_url);

      let initialPlan: DayPlan = profile.use_seed_template
        ? buildOptionalTemplateDay1(profile)
        : buildCustomDayPlanFromProfile(profile);
      let isOffline = true;

      try {
        if (getApiBaseUrl()) {
          const res = await setupProfileOnApi(profile);
          if (res.profile?.active_plan) {
            initialPlan = res.profile.active_plan;
          }
          isOffline = false;
          setLastSyncNote(`Setup saved on ${getApiBaseUrl()}`);
        } else {
          setLastSyncNote('Offline-first custom profile active');
        }
      } catch {
        isOffline = true;
        setLastSyncNote(`API unreachable — setup saved locally (${getApiBaseUrl() || 'offline'})`);
      } finally {
        setOnboardingCompleted(true);
        setUserProfile(profile);
        setEditedPlansByDay({});
        setCurrentPlan(initialPlan);
        setNextDayResult(null);
        setLastFeedback(null);
        setHistory(EMPTY_HISTORY);
        setOfflineMode(isOffline);
        await persist({
          onboardingCompleted: true,
          userProfile: profile,
          currentPlan: initialPlan,
          editedPlansByDay: {},
          nextDayResult: null,
          lastFeedback: null,
          history: EMPTY_HISTORY,
          offlineMode: isOffline,
        });
        setLoading(false);
      }
    },
    [persist]
  );

  const switchDay = useCallback(
    async (dayNumber: number) => {
      if (!userProfile) return;
      const clampedDay = Math.max(1, Math.min(7, dayNumber));
      if (editedPlansByDay[clampedDay]) {
        const preservedPlan = editedPlansByDay[clampedDay];
        setCurrentPlan(preservedPlan);
        await persist({
          onboardingCompleted: true,
          userProfile,
          currentPlan: preservedPlan,
          editedPlansByDay,
          nextDayResult,
          lastFeedback,
          history,
          offlineMode,
        });
        return;
      }

      setLoading(true);
      let nextPlan: DayPlan = userProfile.use_seed_template
        ? buildOptionalTemplateDay(clampedDay, userProfile)
        : buildCustomDayPlanFromProfile(userProfile, clampedDay);
      let isOffline = offlineMode;

      try {
        if (userProfile.use_seed_template && getApiBaseUrl()) {
          nextPlan = await applyTemplateOnApi(clampedDay);
          isOffline = false;
        }
      } catch {
        isOffline = true;
      } finally {
        setCurrentPlan(nextPlan);
        setOfflineMode(isOffline);
        await persist({
          onboardingCompleted: true,
          userProfile,
          currentPlan: nextPlan,
          editedPlansByDay,
          nextDayResult,
          lastFeedback,
          history,
          offlineMode: isOffline,
        });
        setLoading(false);
      }
    },
    [editedPlansByDay, history, lastFeedback, nextDayResult, offlineMode, persist, userProfile]
  );

  const updateExerciseInPlan = useCallback(
    (
      block: 'warmup' | 'main',
      exerciseId: string,
      patch: ExercisePatchInput
    ): string | null => {
      if (!currentPlan || !userProfile) return 'No active plan.';
      const cleanName = patch.name.trim();
      if (!cleanName) return 'Exercise name cannot be empty.';
      const lowered = cleanName.toLowerCase();
      if (BANNED_IMPACT_WORDS.some((w) => lowered.split(/\s+/).includes(w) || lowered.includes(`${w} `))) {
        return 'Zero running/jumping constraint: choose a zero-impact movement.';
      }
      const nextDuration = Math.max(30, Math.min(600, Math.round(patch.duration_sec)));
      const nextReps =
        patch.reps !== undefined && patch.reps !== null
          ? Math.max(1, Math.min(60, Math.round(patch.reps)))
          : null;

      const updated: DayPlan = JSON.parse(JSON.stringify(currentPlan));
      const targetList =
        block === 'warmup' ? updated.warmup_block.exercises : updated.main_workout.exercises;
      const idx = targetList.findIndex((e) => e.exercise_id === exerciseId);
      if (idx === -1) return 'Exercise not found.';

      targetList[idx] = {
        ...targetList[idx],
        name: cleanName,
        duration_sec: nextDuration,
        reps: nextReps,
      };

      updated.warmup_block.total_duration_sec = updated.warmup_block.exercises.reduce(
        (s, e) => s + e.duration_sec,
        0
      );
      updated.main_workout.total_duration_sec = updated.main_workout.exercises.reduce(
        (s, e) => s + e.duration_sec,
        0
      );
      const totalSec =
        updated.warmup_block.total_duration_sec +
        updated.main_workout.total_duration_sec +
        updated.post_workout_block.total_duration_sec;

      const maxAllowedSec = Math.min(40, userProfile.target_duration_minutes) * 60;
      if (totalSec > maxAllowedSec) {
        return `Total duration ${(totalSec / 60).toFixed(1)}m exceeds ${Math.min(40, userProfile.target_duration_minutes)}m ceiling.`;
      }

      updated.total_duration_sec = totalSec;
      updated.total_duration_minutes = Number((totalSec / 60).toFixed(1));
      const nextEditedMap = { ...editedPlansByDay, [updated.day_number]: updated };
      setEditedPlansByDay(nextEditedMap);
      setCurrentPlan(updated);
      persist({
        onboardingCompleted: true,
        userProfile,
        currentPlan: updated,
        editedPlansByDay: nextEditedMap,
        nextDayResult,
        lastFeedback,
        history,
        offlineMode,
      });
      return null;
    },
    [currentPlan, editedPlansByDay, history, lastFeedback, nextDayResult, offlineMode, persist, userProfile]
  );

  const applyOptionalTemplate = useCallback(
    async (dayNumber: number = 1) => {
      if (!userProfile) return;
      setLoading(true);
      let nextPlan = buildOptionalTemplateDay1(userProfile);
      let isOffline = offlineMode;
      try {
        if (getApiBaseUrl()) {
          nextPlan = await applyTemplateOnApi(dayNumber);
          isOffline = false;
          setLastSyncNote(`Applied optional Day ${dayNumber} template from API.`);
        }
      } catch {
        try {
          if (getApiBaseUrl()) {
            nextPlan = await fetchSeedDayFromApi(dayNumber);
            isOffline = false;
          }
        } catch {
          isOffline = true;
          setLastSyncNote('Applied optional template from offline cache.');
        }
      } finally {
        const updatedProfile = { ...userProfile, use_seed_template: true };
        setUserProfile(updatedProfile);
        setEditedPlansByDay({});
        setCurrentPlan(nextPlan);
        setOfflineMode(isOffline);
        await persist({
          onboardingCompleted: true,
          userProfile: updatedProfile,
          currentPlan: nextPlan,
          editedPlansByDay: {},
          nextDayResult,
          lastFeedback,
          history,
          offlineMode: isOffline,
        });
        setLoading(false);
      }
    },
    [history, lastFeedback, nextDayResult, offlineMode, persist, userProfile]
  );

  const refreshFromServer = useCallback(
    async (dayNumber?: number) => {
      if (!currentPlan || !userProfile) return;
      setLoading(true);
      try {
        await runQueueFlush(
          currentPlan,
          userProfile,
          lastFeedback,
          history,
          nextDayResult,
          editedPlansByDay
        );
        let planToKeep = currentPlan;
        const shouldFetchDay =
          dayNumber !== undefined &&
          userProfile.use_seed_template &&
          !editedPlansByDay[dayNumber];
        const [remoteHistory, remoteDayPlan] = await Promise.all([
          fetchSessionHistoryFromApi(7),
          shouldFetchDay ? fetchSeedDayFromApi(dayNumber) : Promise.resolve(null),
        ]);
        if (remoteDayPlan && !editedPlansByDay[remoteDayPlan.day_number]) {
          planToKeep = remoteDayPlan;
          setCurrentPlan(remoteDayPlan);
        }
        setHistory(remoteHistory);
        setOfflineMode(false);
        setLastSyncNote(`Synced with ${getApiBaseUrl()}`);
        await persist({
          onboardingCompleted: true,
          userProfile,
          currentPlan: planToKeep,
          editedPlansByDay,
          nextDayResult,
          lastFeedback,
          history: remoteHistory,
          offlineMode: false,
        });
      } catch (err) {
        setOfflineMode(true);
        if (err instanceof ApiHttpError && err.status === 404) {
          setLastSyncNote(`API 404: ${err.detail}`);
        } else {
          setLastSyncNote(`Offline fallback (${getApiBaseUrl() || 'no URL'} unreachable)`);
        }
      } finally {
        setLoading(false);
      }
    },
    [currentPlan, editedPlansByDay, history, lastFeedback, nextDayResult, persist, runQueueFlush, userProfile]
  );

  const flushOfflineQueue = useCallback(async (): Promise<number> => {
    return runQueueFlush(
      currentPlan,
      userProfile,
      lastFeedback,
      history,
      nextDayResult,
      editedPlansByDay
    );
  }, [currentPlan, editedPlansByDay, history, lastFeedback, nextDayResult, runQueueFlush, userProfile]);

  const submitFeedbackAndMutate = useCallback(
    async (feedback: SessionFeedbackInput): Promise<NextDayPlanResponse> => {
      if (!currentPlan) {
        throw new Error('Complete onboarding setup before logging feedback.');
      }
      setLoading(true);
      const sessionId = `session-day-${currentPlan.day_number}-${Date.now()}`;
      const idempotencyKey = `idem-${sessionId}`;

      try {
        const res = await postFeedbackAndMutateNextDay(
          sessionId,
          currentPlan.day_number,
          feedback,
          idempotencyKey
        );
        const remoteHistory = await fetchSessionHistoryFromApi(7).catch(() =>
          appendOfflineHistoryEntry(history, sessionId, currentPlan.day_number, feedback, res)
        );
        setNextDayResult(res);
        setLastFeedback(feedback);
        setHistory(remoteHistory);
        setOfflineMode(false);
        setSyncStatus(syncQueue.length === 0 ? 'synced' : 'offline_queued');
        setLastSyncNote(`Mutated via API (${res.mutation_source})`);
        await persist({
          onboardingCompleted: true,
          userProfile,
          currentPlan,
          editedPlansByDay,
          nextDayResult: res,
          lastFeedback: feedback,
          history: remoteHistory,
          offlineMode: false,
        });
        return res;
      } catch (err) {
        const offlineRes = buildOfflineNextDayMutation(currentPlan, feedback, userProfile);
        const nextHistory = appendOfflineHistoryEntry(
          history,
          sessionId,
          currentPlan.day_number,
          feedback,
          offlineRes
        );
        const updatedQueue = await enqueueFeedbackItem({
          idempotencyKey,
          sessionId,
          dayNumber: currentPlan.day_number,
          targetDayNumber: (currentPlan.day_number % 7) + 1,
          feedback,
          queuedAt: new Date().toISOString(),
          attempts: 0,
          lastError: err instanceof Error ? err.message : 'Offline',
        });
        setSyncQueue(updatedQueue);
        setSyncStatus('offline_queued');
        setNextDayResult(offlineRes);
        setLastFeedback(feedback);
        setHistory(nextHistory);
        setOfflineMode(true);
        setLastSyncNote(
          err instanceof ApiHttpError && err.status === 404
            ? `API 404 (${err.detail}) — queued & mutated offline.`
            : `Offline mutation applied; queued for sync (${updatedQueue.length} pending).`
        );
        await persist({
          onboardingCompleted: true,
          userProfile,
          currentPlan,
          editedPlansByDay,
          nextDayResult: offlineRes,
          lastFeedback: feedback,
          history: nextHistory,
          offlineMode: true,
        });
        return offlineRes;
      } finally {
        setLoading(false);
      }
    },
    [currentPlan, editedPlansByDay, history, persist, syncQueue.length, userProfile]
  );

  const applyNextDayAsToday = useCallback(() => {
    if (!nextDayResult) return;
    const adopted = nextDayResult.mutated_plan;
    const nextEditedMap = { ...editedPlansByDay, [adopted.day_number]: adopted };
    setEditedPlansByDay(nextEditedMap);
    setCurrentPlan(adopted);
    persist({
      onboardingCompleted: true,
      userProfile,
      currentPlan: adopted,
      editedPlansByDay: nextEditedMap,
      nextDayResult,
      lastFeedback,
      history,
      offlineMode,
    });
  }, [editedPlansByDay, history, lastFeedback, nextDayResult, offlineMode, persist, userProfile]);

  const resetWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      await AsyncStorage.multiRemove([STORAGE_KEY, LEGACY_STORAGE_KEY]);
      await clearSyncQueue();
      await resetWorkspaceOnApi().catch(() => undefined);
    } finally {
      setOnboardingCompleted(false);
      setUserProfile(null);
      setEditedPlansByDay({});
      setCurrentPlan(null);
      setNextDayResult(null);
      setLastFeedback(null);
      setHistory(EMPTY_HISTORY);
      setSyncQueue([]);
      setSyncStatus('idle');
      setOfflineMode(true);
      setLastSyncNote('Workspace reset to fresh start.');
      setLoading(false);
    }
  }, []);

  const activeBadges = useMemo(() => {
    if (nextDayResult?.diff_badges?.length) {
      return nextDayResult.diff_badges;
    }
    return DEFAULT_BADGES;
  }, [nextDayResult]);

  const value: WorkoutContextValue = {
    hydrated,
    onboardingCompleted,
    userProfile,
    currentPlan,
    editedPlansByDay,
    nextDayResult,
    lastFeedback,
    history,
    offlineMode,
    loading,
    apiBaseUrl: getApiBaseUrl(),
    lastSyncNote,
    syncQueue,
    syncStatus,
    activeBadges,
    completeOnboarding,
    applyOptionalTemplate,
    switchDay,
    updateExerciseInPlan,
    refreshFromServer,
    flushOfflineQueue,
    submitFeedbackAndMutate,
    applyNextDayAsToday,
    resetWorkspace,
  };

  return React.createElement(WorkoutContext.Provider, { value }, children);
};

export function useWorkoutStore(): WorkoutContextValue {
  const ctx = useContext(WorkoutContext);
  if (!ctx) {
    throw new Error('useWorkoutStore must be used inside WorkoutProvider');
  }
  return ctx;
}
