# Architecture & Design Decisions

## 1. Mobile Framework Choice: React Native (Expo + TypeScript)

**Why React Native / Expo instead of Flutter:**
1. **Zero-cost cross-platform development on Windows/Linux/macOS**: Expo allows instant Android/iOS preview via Expo Go and local Metro bundler with zero paid developer accounts or macOS hardware required during scaffolding.
2. **Type-safe API contract mirroring**: Sharing TypeScript interfaces (`mobile/src/types/workout.ts`) directly alongside the Pydantic v2 backend schemas (`backend/schemas.py`) guarantees deterministic parity between server mutations and the offline client mirror (`mobile/src/data/seedPlan.ts`).
3. **Native TTS & On-Device Pose Path**: `expo-speech` delivers zero-cost offline voice cues out of the box, while `expo-camera` + `OnDevicePoseEvaluator` (`mobile/src/pose/PoseEvaluator.ts`) cleanly isolates MediaPipe Pose / MoveNet Lightning keypoint ingestion, sliding-window + EMA angle smoothing, and occlusion pause without ever storing or uploading video frames.

## 2. Offline-First & Zero-Cost Backend Resilience

- **Fresh-Start & Zero Hardcoded Defaults**: On first launch (`GET /profile` -> `{configured: false}`), no active plan, city coordinates, timings, or user soreness defaults are pre-populated. Users complete `OnboardingScreen` to configure their own schedule, duration, floor space, weather threshold, and optional API endpoint, or explicitly trigger `seed_7day_plan.json` (`POST /plans/template/apply`). `POST /reset` + `resetWorkspace()` wipe all persisted state cleanly.
- **Client & Offline Sync Queue**: Reads cached profile/plan state from `AsyncStorage` (`matteposture_offline_state_v2`). Offline-submitted feedback payloads are persisted in `matteposture_sync_queue_v1` with `Idempotency-Key` deduplication and automatically flushed FIFO when `GET /health` succeeds.
- **Backend**: Runs deterministic rules (`backend/services/mutation_engine.py`) *first* to guarantee strict <=40 min ceiling, <=2 carried-forward moves, zero running/jumping, and mandatory post-workout decompression. Optional free-tier Gemini Flash or Groq adapters (`backend/services/llm_adapter.py`) only refine coaching/bath notes and pass through `LLMRefinementPatch` Pydantic validation; any missing key, timeout, HTTP 429 rate-limit, or schema error falls back seamlessly to `deterministic`.
- **Weather Hook**: Open-Meteo (`https://api.open-meteo.com/v1/forecast`) requires no API key and triggers cold-weather warm-up extension when ambient temperature is <= the user's `cold_temp_threshold_c` (or `16.0 C` config default), falling back silently when offline.
  - *Threshold Choice (`16.0 C` vs `18.0 C`)*: `COLD_TEMP_THRESHOLD_C=16.0` is intentionally aligned across `.env.example` and `backend/config.py` so only genuine winter indoor chill (`<= 16.0 C`) extends the warm-up automatically; `18.0 C` is treated as mild indoor ambient unless overridden during onboarding or in `.env`.
- **Native Pose Frame-Processor Boundary**: `useMoveNetFrameProcessor` (`mobile/src/pose/VisionCameraFrameProcessor.ts`) binds `react-native-vision-camera` + `react-native-fast-tflite` (bundled `assets/models/movenet_singlepose_lightning.tflite`) into `VisionCameraPoseBridge.toPoseFrame()` with `zeroVideoUpload: true` enforced, while `Expo Go` automatically falls back to `buildSamplePoseFrame()`.

## 3. Strict Visual Theme & Diff Visibility

- **Palette**: Canvas `#0B0F12`, Card `#131A20`, Panel `#1B242C`, Hairline border `rgba(180,205,215,0.14)`, Primary `#ECF2F5`, Secondary `#9AAAB5`, Muted `#687884`, Teal `#2A9D8F`, Warm Amber `#D99B26`, Terracotta `#C95D4B`, restrained metallic Forest-Sage `#3D6B5E`.
- **Every screen** (`TodayPlanScreen`, `WorkoutPlayerScreen`, `NextDayDiffScreen`, and `FeedbackModal`) renders `DiffBadgeStrip` + item-level `DiffBadge` pills (`"Carried Forward"`, `"Post-Workout Swapped"`, `"Warm-Up Extended"`).
