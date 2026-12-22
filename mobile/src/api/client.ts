import {
  DayPlan,
  NextDayPlanResponse,
  SessionFeedbackInput,
  SessionHistoryResponse,
  UserOnboardingInput,
} from '../types/workout';

declare const process:
  | { env?: Record<string, string | undefined> }
  | undefined;

function normalizeBaseUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '');
}

let runtimeApiBaseUrl = normalizeBaseUrl(
  (typeof process !== 'undefined' && process?.env?.EXPO_PUBLIC_API_URL) || ''
);

export function getApiBaseUrl(): string {
  return runtimeApiBaseUrl;
}

/**
 * Allows setting or clearing the API base URL at runtime (e.g. a local LAN IP
 * such as http://192.168.1.42:8000 for phone testing, or '' for pure offline mode).
 */
export function setRuntimeApiBaseUrl(url: string): string {
  runtimeApiBaseUrl = normalizeBaseUrl(url);
  return runtimeApiBaseUrl;
}

export class ApiHttpError extends Error {
  readonly status: number;
  readonly detail: string;

  constructor(status: number, detail: string) {
    super(`HTTP ${status}: ${detail}`);
    this.name = 'ApiHttpError';
    this.status = status;
    this.detail = detail;
  }
}

async function fetchJson<T>(path: string, options?: RequestInit): Promise<T> {
  if (!runtimeApiBaseUrl) {
    throw new Error('API URL not configured (offline mode)');
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${runtimeApiBaseUrl}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers ?? {}),
      },
    });
    if (!res.ok) {
      let detail = res.statusText || 'Request failed';
      try {
        const body = (await res.json()) as { detail?: string };
        if (body && typeof body.detail === 'string') {
          detail = body.detail;
        }
      } catch {
        // Ignore non-JSON error bodies
      }
      throw new ApiHttpError(res.status, detail);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

export async function checkApiHealth(): Promise<boolean> {
  if (!runtimeApiBaseUrl) return false;
  try {
    const data = await fetchJson<{ status?: string }>('/health');
    return data?.status === 'ok';
  } catch {
    return false;
  }
}

export async function setupProfileOnApi(
  profile: UserOnboardingInput
): Promise<{ configured: boolean; profile: { active_plan?: DayPlan | null } | null }> {
  return fetchJson('/profile/setup', {
    method: 'POST',
    body: JSON.stringify({
      target_duration_minutes: profile.target_duration_minutes,
      days_per_week: profile.days_per_week,
      preferred_time_window: profile.preferred_time_window,
      goals: profile.goals,
      floor_space_footprint: profile.floor_space_footprint,
      equipment: profile.equipment,
      cold_temp_threshold_c: profile.cold_temp_threshold_c,
      llm_provider: profile.llm_provider,
      focus_mode: profile.focus_mode ?? 'full_body',
      use_seed_template: profile.use_seed_template,
      seed_day_number: profile.seed_day_number ?? 1,
    }),
  });
}

export async function applyTemplateOnApi(dayNumber: number): Promise<DayPlan> {
  return fetchJson<DayPlan>('/plans/template/apply', {
    method: 'POST',
    body: JSON.stringify({ day_number: dayNumber }),
  });
}

export async function resetWorkspaceOnApi(): Promise<void> {
  if (!runtimeApiBaseUrl) return;
  await fetchJson('/reset', { method: 'POST' });
}

export async function fetchSeedDayFromApi(dayNumber: number): Promise<DayPlan> {
  return fetchJson<DayPlan>(`/plans/seed/${dayNumber}`);
}

export async function fetchSessionHistoryFromApi(
  limit: number = 7
): Promise<SessionHistoryResponse> {
  return fetchJson<SessionHistoryResponse>(`/sessions/history?limit=${limit}`);
}

export async function postFeedbackAndMutateNextDay(
  sessionId: string,
  dayNumber: number,
  feedback: SessionFeedbackInput,
  idempotencyKey?: string
): Promise<NextDayPlanResponse> {
  const headers: Record<string, string> = {};
  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }
  await fetchJson(`/sessions/${encodeURIComponent(sessionId)}/feedback?day_number=${dayNumber}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      ...feedback,
      ...(idempotencyKey ? { idempotency_key: idempotencyKey } : {}),
    }),
  });

  return fetchJson<NextDayPlanResponse>('/plans/next-day', {
    method: 'POST',
    body: JSON.stringify({
      session_id: sessionId,
      target_day_number: (dayNumber % 7) + 1,
      use_llm: true,
    }),
  });
}
