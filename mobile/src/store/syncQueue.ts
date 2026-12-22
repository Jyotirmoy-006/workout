import AsyncStorage from '@react-native-async-storage/async-storage';
import { NextDayPlanResponse, QueuedFeedbackItem } from '../types/workout';

export const SYNC_QUEUE_STORAGE_KEY = 'matteposture_sync_queue_v1';

export async function loadSyncQueue(): Promise<QueuedFeedbackItem[]> {
  try {
    const raw = await AsyncStorage.getItem(SYNC_QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedFeedbackItem[]) : [];
  } catch {
    return [];
  }
}

export async function saveSyncQueue(queue: QueuedFeedbackItem[]): Promise<void> {
  try {
    await AsyncStorage.setItem(SYNC_QUEUE_STORAGE_KEY, JSON.stringify(queue));
  } catch {
    // Ignore storage quota issues in restricted environments
  }
}

export async function clearSyncQueue(): Promise<void> {
  try {
    await AsyncStorage.removeItem(SYNC_QUEUE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export async function enqueueFeedbackItem(
  item: QueuedFeedbackItem
): Promise<QueuedFeedbackItem[]> {
  const existing = await loadSyncQueue();
  if (existing.some((entry) => entry.idempotencyKey === item.idempotencyKey)) {
    return existing;
  }
  const next = [...existing, item];
  await saveSyncQueue(next);
  return next;
}

export interface FlushSyncQueueOptions {
  checkHealth: () => Promise<boolean>;
  submitItem: (item: QueuedFeedbackItem) => Promise<NextDayPlanResponse>;
}

export interface FlushSyncQueueResult {
  healthy: boolean;
  flushedCount: number;
  remainingQueue: QueuedFeedbackItem[];
  latestResult: NextDayPlanResponse | null;
}

export async function flushSyncQueue({
  checkHealth,
  submitItem,
}: FlushSyncQueueOptions): Promise<FlushSyncQueueResult> {
  const queue = await loadSyncQueue();
  if (queue.length === 0) {
    return {
      healthy: true,
      flushedCount: 0,
      remainingQueue: [],
      latestResult: null,
    };
  }

  const healthy = await checkHealth();
  if (!healthy) {
    return {
      healthy: false,
      flushedCount: 0,
      remainingQueue: queue,
      latestResult: null,
    };
  }

  let flushedCount = 0;
  let latestResult: NextDayPlanResponse | null = null;
  const remaining: QueuedFeedbackItem[] = [];

  for (let i = 0; i < queue.length; i += 1) {
    const item = queue[i];
    try {
      latestResult = await submitItem(item);
      flushedCount += 1;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sync failed';
      remaining.push({
        ...item,
        attempts: item.attempts + 1,
        lastError: message,
      });
      // Keep subsequent items in FIFO order if connection dropped mid-flush
      for (let j = i + 1; j < queue.length; j += 1) {
        remaining.push(queue[j]);
      }
      break;
    }
  }

  await saveSyncQueue(remaining);
  return {
    healthy: true,
    flushedCount,
    remainingQueue: remaining,
    latestResult,
  };
}
