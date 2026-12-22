# ANTIGRAVITY_PHASE2_REPORT

## 1. Exact Files Modified / Added & Config Mismatches Resolved

### Files Modified
- `backend/config.py`: Enforced normalized `Literal["auto", "gemini", "groq", "none"]` for `llm_provider` (case-insensitive normalization + `"gemini_flash"` / `"off"` aliases) and documented `cold_temp_threshold_c = 16.0` alignment with `.env.example`.
- `backend/services/llm_adapter.py`: Normalized `settings.llm_provider` and stripped model/API key strings so `LLM_PROVIDER=gemini` routes strictly to Gemini Flash without leaking to Groq and falls back cleanly to `deterministic` on missing keys, HTTP errors, or Pydantic validation failures.
- `backend/services/weather_service.py`: Added optional `use_default_coords` opt-in while preserving offline safety when coordinates are omitted, and documented the `16.0 C` (winter chill trigger) vs `18.0 C` (mild indoor ambient) threshold choice.
- `backend/schemas.py`: Added `RegionCount`, `SessionHistoryEntry`, and `SessionHistoryResponse` contracts.
- `backend/main.py`: Added `GET /sessions/history` joining `workout_sessions`, `session_feedback`, and `mutated_plans`, and tightened `POST /plans/next-day` to return a clear `404` detail whenever both prior recorded feedback and inline `feedback` payload are absent.
- `tests/test_api_feedback_and_plan.py`: Added `test_missing_session_and_empty_request_return_clear_404` and `test_sessions_history_joins_sessions_feedback_and_mutated_plans`.
- `tests/test_llm_and_weather.py`: Added `test_llm_provider_gemini_mode_never_crosses_to_groq_and_handles_missing_key`.
- `mobile/src/types/workout.ts`: Added TypeScript interfaces matching `SessionHistoryResponse`.
- `mobile/src/api/client.ts`: Added `ApiHttpError` with parsed server `detail`, `fetchSessionHistoryFromApi()`, `getApiBaseUrl()`, `setRuntimeApiBaseUrl()`, trailing-slash normalization on `EXPO_PUBLIC_API_URL`, and safe `process` declaration for React Native TypeScript.
- `mobile/src/store/workoutStore.ts`: Added `history` sync + offline history appending, surfaced `apiBaseUrl` and `lastSyncNote` (including 404 detail handling), and fixed `.ts` JSX usage via `React.createElement`.
- `mobile/src/screens/TodayPlanScreen.tsx`: Added the `WEEKLY STIFFNESS & BATH RECOVERY` trend strip (day pill, RPE color indicator in `#2A9D8F` / `#D99B26` / `#C95D4B`, bath badge in `#3D6B5E`, primary muscle flag, and bath rate).
- `mobile/src/pose/types.ts`, `mobile/src/pose/PoseEvaluator.ts`, `mobile/src/components/PoseHudOverlay.tsx`: Added `NativePosePacket`, `NativeFrameProcessorAdapter`, `VisionCameraPoseBridge` (17-pt MoveNet COCO & 33-pt MediaPipe mapping with `zeroVideoUpload: true`), and `createNativePoseFrameAdapter()` while keeping occlusion pause and `buildSamplePoseFrame()` Expo Go fallback intact.
- `docs/ARCHITECTURE.md` & `docs/DEPLOYMENT.md`: Documented the `16.0 C` vs `18.0 C` threshold rationale, native pose bridge boundary, and LAN Wi-Fi/hotspot phone testing steps.

### Files Added
- `.github/workflows/ci.yml`: GitHub Actions CI running `pytest -v` (`backend-tests`) and `npm ci && npm run typecheck` (`mobile-typecheck`).
- `.gitignore`: Excludes `.env`, `*.db`, `__pycache__/`, `.pytest_cache/`, `mobile/node_modules/`, and `.expo/`.
- `mobile/package-lock.json`: Generated during `npm install` (`1136` packages) for reproducible CI `npm ci`.
- `ANTIGRAVITY_PHASE2_REPORT.md`: This Phase 2 handoff report.

### Config Mismatches Resolved
1. `LLM_PROVIDER=gemini` normalization: `backend/config.py` and `backend/services/llm_adapter.py` now normalize case/whitespace and strictly restrict `LLM_PROVIDER=gemini` to Gemini Flash without falling through to Groq.
2. `GEMINI_MODEL` & `COLD_TEMP_THRESHOLD_C` alignment: Both `.env.example` and `backend/config.py` default to `gemini-2.0-flash` and `16.0 C` (intentional indoor winter-chill cutoff; `18.0 C` is treated as mild indoor ambient unless overridden via `COLD_TEMP_THRESHOLD_C`).
3. Missing feedback `404` gap: Previously `POST /plans/next-day` with `{}` silently fabricated default feedback; it now checks for prior feedback or inline payload and returns `404` with actionable detail when neither exists.
4. Mobile TypeScript compile issues caught & resolved: Replaced JSX inside `mobile/src/store/workoutStore.ts` with `React.createElement(...)` and declared ambient `process.env` in `mobile/src/api/client.ts`.

---

## 2. Verified Pytest + TypeScript Check Results

- **Backend (`pytest -v`)**: **13 passed, 0 failed, 0 skipped** in `0.27s`.
  - `tests/test_api_feedback_and_plan.py`: 5 passed
  - `tests/test_llm_and_weather.py`: 4 passed
  - `tests/test_mutation_engine.py`: 4 passed
- **Mobile (`cd mobile && npm install && npm run typecheck`)**:
  - `npm install`: 1136 packages installed cleanly (`mobile/package-lock.json` generated).
  - `tsc --noEmit`: **0 TypeScript errors**, exit code `0`.

---

## 3. Sample `GET /sessions/history` & `hip_girdle` Mutation Verification

Observed from running `TestClient` against `create_app()` after `POST /sessions/demo-1230/feedback?day_number=1` (`too_stiff` on `d1-bird-dog`, `post_muscle_flags=["hip_girdle"]`, `stamina_rpe=4`, `completion_ratio=0.72`, `bath_taken=true`, `ambient_temp_c=12.0`) and `POST /plans/next-day`:

- **`HIP_GIRDLE_RELIEF`**: `['Kneeling Hip Flexor Hold', 'Figure-Four Hip Unwind', 'Slow Bridge Mobility']`
- **`MUTATED_MIN`**: `39.3` (within strict `<= 40.0 min` ceiling)
- **`GET /sessions/history` output**:
```json
{
  "total_sessions": 1,
  "total_mutated_plans": 1,
  "bath_taken_rate": 1.0,
  "avg_stamina_rpe": 4.0,
  "top_flagged_regions": [
    {
      "region": "hip_girdle",
      "count": 1
    }
  ],
  "items": [
    {
      "session_id": "demo-1230",
      "day_number": 1,
      "scheduled_window": "12:30 PM Pre-Bath / Pre-Lunch",
      "status": "completed",
      "created_at": "2026-12-22T07:59:24.333505",
      "stamina_rpe": 4,
      "completion_ratio": 0.72,
      "bath_taken": true,
      "post_muscle_flags": [
        "hip_girdle"
      ],
      "missed_count": 1,
      "mutated_plan_id": "88177a2c-d7f3-4a9f-9e04-b33c06d1fb3e",
      "target_day_number": 2,
      "mutation_source": "deterministic",
      "mutated_duration_minutes": 39.3,
      "active_diff_badges": [
        "Carried Forward",
        "Post-Workout Swapped",
        "Warm-Up Extended"
      ]
    }
  ]
}
```

---

## 4. Phone LAN Testing Instructions (12:30 PM Pre-Bath/Lunch Flow) & Native Blockers

### Phone LAN Testing (Zero-Cost Local Wi-Fi / Hotspot)
1. Start FastAPI on your PC listening on all LAN interfaces:
   ```powershell
   uvicorn backend.main:app --host 0.0.0.0 --port 8000
   ```
2. Check your PC's Wi-Fi/hotspot IPv4 address via `ipconfig` (e.g., `192.168.1.42`) and ensure Windows Defender Firewall allows inbound TCP `8000` on Private networks.
3. Launch Expo with your LAN IP override:
   ```powershell
   cd mobile
   $env:EXPO_PUBLIC_API_URL="http://192.168.1.42:8000"; npx expo start --lan
   ```
4. Open **Expo Go** on your phone on the same Wi-Fi/hotspot and scan the QR code:
   - **Today 12:30**: inspect Day 1 plan, weekly stiffness/bath strip, and diff badges (`Carried Forward`, `Post-Workout Swapped`, `Warm-Up Extended`).
   - **Guided Player**: run voice TTS timer + guided step cards (`Setup`, `Execution`, `Breathing Cue`, `Common Mistake`) + Pose HUD simulation/occlusion pause toggle.
   - **Log Pre/Post Feedback -> Next-Day Diff**: submit `hip_girdle` + `too_stiff` + `bath_taken`, verify `/sessions/{id}/feedback` + `/plans/next-day` mutation (or instant offline cache fallback if the laptop disconnects).

### Remaining Native Build Blockers
- **Live Camera TFLite / MediaPipe Frame Processing**: Expo Go cannot run custom JSI/C++ frame processors (`react-native-vision-camera` + `react-native-fast-tflite` / MediaPipe Tasks Vision). Real-time on-device camera keypoints require generating a custom **Expo Dev Client** (`npx expo prebuild` + Android SDK/Gradle or free EAS cloud build quota) and feeding normalized `[x, y, score]` tuples into `VisionCameraPoseBridge.toPoseFrame()`.
- **Offline Multi-Day Sync Reconciliation**: Sessions logged while offline stay in `AsyncStorage` (`matteposture_offline_state_v2`) and are not yet re-uploaded to `POST /sessions/{id}/feedback` upon reconnection.

---

## 5. Top 3 Next Tasks for Phase 3

1. **Wire Custom Expo Dev Client Camera Frame Processor**: Add `react-native-vision-camera` + `react-native-fast-tflite` (MoveNet Lightning `.tflite` bundled locally as an asset) in a custom Dev Client and stream `[x, y, score]` landmarks directly into `VisionCameraPoseBridge`.
2. **Add Offline-to-Online Sync Queue**: Queue offline-submitted feedback payloads in `AsyncStorage` and flush them idempotently to `POST /sessions/{id}/feedback` when `/health` becomes reachable.
3. **Add Automated Mobile Component & Pose Unit Tests (Jest)**: Test `OnDevicePoseEvaluator` (`VisionCameraPoseBridge`, `SlidingWindowAngleSmoother`, occlusion pause, `zeroVideoUpload: true`) and `buildOfflineNextDayMutation()` in CI alongside `tsc --noEmit`.
