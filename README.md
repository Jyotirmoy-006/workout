# MattePosture 12:30 — Zero-Investment Posture & Winter Mobility App

Offline-first mobile client (React Native / Expo) + FastAPI backend engineered for:
- **Tight indoor floor spaces** (`2.0m x 1.5m` mat footprint)
- **Zero equipment & zero running/jumping**
- **Winter muscle stiffness & low stamina protection** (`30-40 min` strict ceiling)
- **12:30 PM Pre-Bath / Pre-Lunch schedule** with mandatory post-workout decompression & bath recovery guidance

## Repository Structure

```text
├── backend/
│   ├── main.py                     # FastAPI endpoints (/health, /plans/seed, /sessions/{id}/feedback, /plans/next-day)
│   ├── config.py                   # Zero-cost env settings
│   ├── database.py                 # SQLite & PostgreSQL-ready SQLAlchemy engine
│   ├── models.py                   # ORM tables (workout_sessions, session_feedback, mutated_plans)
│   ├── schemas.py                  # Pydantic v2 contracts & safety validators
│   ├── requirements.txt
│   ├── data/seed_7day_plan.json    # 7-day no-equipment, no-running indoor program
│   └── services/
│       ├── seed_loader.py          # 7-day seed parser + mandatory decompression builder
│       ├── mutation_engine.py      # Deterministic carry-forward, warm-up extension & 5-7m relief swap
│       ├── llm_adapter.py          # Free-tier Gemini Flash / Groq adapter + Pydantic validation + fallback
│       └── weather_service.py      # Keyless Open-Meteo cold-weather warm-up hook
├── mobile/
│   ├── App.tsx                     # Tab shell (Today 12:30, Guided Player, Next-Day Diff)
│   └── src/
│       ├── theme/tokens.ts         # Strict dark matte palette (#0B0F12 / #131A20 / #1B242C / #2A9D8F / #D99B26 / #C95D4B / #3D6B5E)
│       ├── pose/                   # On-device MediaPipe/MoveNet interface, angle smoothing, occlusion pause
│       ├── hooks/useVoiceTimer.ts  # Offline TTS cueing + occlusion-aware timer
│       ├── store/workoutStore.ts   # AsyncStorage offline-first cache + API sync
│       ├── components/             # DiffBadgeStrip, MatteCard, PoseHudOverlay, FeedbackModal
│       └── screens/                # TodayPlanScreen, WorkoutPlayerScreen, NextDayDiffScreen
├── tests/                          # pytest unit & API integration tests
└── docs/                           # ARCHITECTURE.md & DEPLOYMENT.md
```

## Quickstart (Local Zero-Cost)

### 1. Run Backend & Tests
```bash
pip install -r backend/requirements.txt
pytest -v
uvicorn backend.main:app --reload --port 8000
```

### 2. Run Mobile Client
```bash
cd mobile
npm install
npx expo start
```

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for zero-cost Render / Hugging Face Spaces + Neon / Supabase PostgreSQL setup, and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for framework & pose-module details.
