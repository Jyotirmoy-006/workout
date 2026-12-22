# ANTIGRAVITY_PHASE3_REPORT

## 1. Exact Files Modified / Added & Hardcoded Defaults Removed

### Hardcoded Defaults Removed
- **Fixed City / Coordinates**: Removed `28.6139` / `77.2090` from `backend/config.py` (`default_latitude = None`, `default_longitude = None`) and `.env.example` (`DEFAULT_LATITUDE=`, `DEFAULT_LONGITUDE=`).
- **Pre-Populated Active Plan & Fixed Schedule/Space**:
  - Removed auto-loaded `OFFLINE_BASELINE_DAY_1` from `mobile/src/store/workoutStore.ts` and `mobile/src/data/seedPlan.ts`; `mobile/App.tsx` now gates `TodayPlanScreen`, `WorkoutPlayerScreen`, and `NextDayDiffScreen` behind `OnboardingScreen` (`onboardingCompleted === false`, `currentPlan === null` on first launch).
  - Removed hardcoded `"12:30 PM Pre-Bath / Pre-Lunch"` and `"2.0m x 1.5m"` defaults from `backend/models.py` (`WorkoutSessionRecord.scheduled_window = ""`), `backend/schemas.py` (`DayPlan.schedule_window = ""`, `DayPlan.floor_space_footprint = ""`, `ExerciseItem.floor_footprint = ""`), `backend/services/mutation_engine.py` (parameterized `schedule_window`, `floor_space_footprint`, `max_minutes`), and `mobile/src/api/client.ts` (`EXPO_PUBLIC_API_URL` defaults to `''` unless set or entered during onboarding).
- **Pre-Filled User Soreness / Stamina / Bath Defaults**:
  - Cleared pre-filled `['hip_girdle']`, `rpe = 3`, `completionRatio = 0.85`, and `bathTaken = true` in `mobile/src/components/FeedbackModal.tsx` (now `flags = []`, `rpe = null`, `completionRatio = null`, `bathTaken = false`).
  - Removed the hardcoded winter `hip_girdle` simulation button from `mobile/src/screens/NextDayDiffScreen.tsx`.

### Files Modified
- `backend/config.py`, `.env.example`
- `backend/models.py`: Added `UserProfileRecord` (`user_profiles`) and `SessionFeedbackRecord.idempotency_key`.
- `backend/schemas.py`: Added `UserProfileInput`, `UserProfileResponse`, `ProfileStatusResponse`, `TemplateApplyRequest`, `ResetResponse`, and `SessionFeedbackInput.idempotency_key`.
- `backend/services/seed_loader.py`: Added `build_custom_baseline_plan()` and parameterized `get_seed_day_plan()` strictly as an optional user-triggered template.
- `backend/services/mutation_engine.py` & `backend/services/weather_service.py`: Parameterized `schedule_window`, `floor_space_footprint`, `max_minutes`, and `cold_threshold_override_c`.
- `backend/main.py`: Added `GET /profile`, `POST /profile/setup`, `POST /plans/template/apply`, `POST /reset`, idempotent `POST /sessions/{session_id}/feedback` (`Idempotency-Key` header / body), and user-profile-aware `/plans/next-day`.
- `mobile/package.json`, `mobile/tsconfig.json`, `mobile/app.json`, `mobile/App.tsx`
- `mobile/src/types/workout.ts`, `mobile/src/api/client.ts`, `mobile/src/data/seedPlan.ts`, `mobile/src/store/workoutStore.ts`
- `mobile/src/components/FeedbackModal.tsx`, `mobile/src/components/PoseHudOverlay.tsx`
- `mobile/src/screens/TodayPlanScreen.tsx`, `mobile/src/screens/WorkoutPlayerScreen.tsx`, `mobile/src/screens/NextDayDiffScreen.tsx`
- `.github/workflows/ci.yml`, `docs/ARCHITECTURE.md`, `docs/DEPLOYMENT.md`

### Files Added
- `mobile/src/screens/OnboardingScreen.tsx`: Fresh Setup onboarding form (duration, days/week, time window, goals, floor space, equipment, cold-temp threshold, API URL, LLM provider, and Custom vs Optional Template choice).
- `mobile/src/store/syncQueue.ts`: Persistent `AsyncStorage` (`matteposture_sync_queue_v1`) FIFO queue with idempotency deduplication and health-gated flushing.
- `mobile/src/pose/VisionCameraFrameProcessor.ts`, `mobile/src/pose/tflite.d.ts`, `mobile/metro.config.js`, `mobile/assets/models/movenet_singlepose_lightning.tflite`, `mobile/assets/models/README.md`: Custom Expo Dev Client frame-processor binding for `react-native-vision-camera` + `react-native-fast-tflite` feeding `VisionCameraPoseBridge.toPoseFrame()` (`zeroVideoUpload: true`).
- `mobile/jest.config.js`, `mobile/src/__mocks__/tfliteMock.ts`, `mobile/src/__tests__/poseEvaluator.test.ts`, `mobile/src/__tests__/offlineMutationAndReset.test.ts`
- `tests/test_fresh_start_and_reset.py`
- `ANTIGRAVITY_PHASE3_REPORT.md`

---

## 2. Verified Pytest, `tsc --noEmit`, and Jest Results

- **Backend (`pytest -v`)**: **16 passed, 0 failed, 0 skipped** (`0.36s`).
  - `tests/test_api_feedback_and_plan.py`: 5 passed
  - `tests/test_fresh_start_and_reset.py`: 3 passed
  - `tests/test_llm_and_weather.py`: 4 passed
  - `tests/test_mutation_engine.py`: 4 passed
- **Mobile TypeScript (`cd mobile && npm run typecheck`)**: **0 errors**, exit code `0`.
- **Mobile Jest (`cd mobile && npm test`)**: **2 test suites passed, 2 total; 7 tests passed, 0 failed, 0 skipped** (`3.312s`).
  - `src/__tests__/poseEvaluator.test.ts`: MoveNet `[y, x, score]` decoding + `zeroVideoUpload: true`, MediaPipe-33 mapping, `SlidingWindowAngleSmoother`, occlusion pause.
  - `src/__tests__/offlineMutationAndReset.test.ts`: custom vs optional template builders, `buildOfflineNextDayMutation()` carry-forward & `hip_girdle` relief, and `syncQueue` idempotent enqueue/flush/clear.

---

## 3. Fresh-Start / Reset Verification & Offline Sync Queue Behavior

- **Fresh Startup (`GET /profile`, `GET /sessions/history`, `OnboardingScreen`)**:
  - Verified on fresh SQLite DB: `GET /profile` returns `{"configured": false, "profile": null}` and `GET /sessions/history` returns `total_sessions: 0, items: []`.
  - Mobile client renders `OnboardingScreen` exclusively until `completeOnboarding()` saves user-entered profile + either custom baseline (`use_seed_template: false`) or explicit optional template (`use_seed_template: true`).
- **Reset / Start Fresh (`POST /reset` + `resetWorkspace()`)**:
  - `resetWorkspace()` deletes `matteposture_offline_state_v2`, `matteposture_offline_state_v1`, and `matteposture_sync_queue_v1` from `AsyncStorage`, calls `POST /reset` to wipe `user_profiles`, `workout_sessions`, `session_feedback`, and `mutated_plans`, and returns immediately to `OnboardingScreen`.
- **Offline Sync Queue (`mobile/src/store/syncQueue.ts`)**:
  - When `postFeedbackAndMutateNextDay` fails offline, the payload is mutated locally (`buildOfflineNextDayMutation`) and queued in `matteposture_sync_queue_v1` keyed by `idempotencyKey`.
  - On app resume, `refreshFromServer()`, or tapping `Flush Queue (N)` on `TodayPlanScreen`, `flushSyncQueue()` checks `GET /health` first, replays items FIFO with `Idempotency-Key` (deduplicated server-side in `SessionFeedbackRecord.idempotency_key`), and removes flushed entries from `AsyncStorage`.

---

## 4. Native Dev Client Build Notes & Remaining Blockers

- **MoveNet `.tflite` Weights Binary**: Fetching `movenet/singlepose/lightning/tflite/int8/4.tflite` from `storage.googleapis.com/tfhub-lite-models` returned HTTP `403 Forbidden`, so a `TFL3` placeholder file (`mobile/assets/models/movenet_singlepose_lightning.tflite`) and `mobile/assets/models/README.md` are committed so Metro and TypeScript bundle cleanly. Replace it with the real Apache-2.0 binary before building a native APK/IPA.
- **Native Resize / Tensor Conversion**: In a full native Dev Client build, raw camera YUV/BGRA frames typically require `vision-camera-resize-plugin` to resize frames to `192x192` RGB `Uint8Array` before `plugin.model.runSync(...)`.
- **Expo Go Boundary**: Expo Go has no native `CameraView`/`Tflite` JSI bindings; `isNativeFrameProcessorAvailable()` returns `false` and `PoseHudOverlay` runs the `EXPO GO SIM` fallback cleanly.

---

## 5. Top 3 Concrete Next Tasks for Phase 4

1. **Bundle Real MoveNet `.tflite` Binary & `vision-camera-resize-plugin`**: Download the Apache-2.0 `singlepose-lightning-tflite-int8` weights into `mobile/assets/models/movenet_singlepose_lightning.tflite`, wire `vision-camera-resize-plugin` (`192x192` RGB) inside `useMoveNetFrameProcessor`, and verify on a physical Android Dev Client via `npx expo prebuild`.
2. **Add Multi-Day Session & Template Editing UI**: Allow users to customize individual exercises inside their custom baseline plan (duration/reps/swap) and advance across Days 1–7 from `TodayPlanScreen`.
3. **Add React Native Testing Library Render Tests**: Test `OnboardingScreen` validation, `FeedbackModal` zero-defaults enforcement, and `TodayPlanScreen` reset/flush flows in Jest CI.
