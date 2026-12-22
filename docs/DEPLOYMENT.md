# Zero-Cost Deployment Guide

All components are designed to run on free tiers with **zero paid APIs, hosting, or assets**.

## 1. Free PostgreSQL Database (Neon or Supabase)

### Option A: Neon Free Tier
1. Create a free project at https://neon.tech (no credit card required).
2. Copy the PostgreSQL connection string (`postgresql://user:pass@ep-...neon.tech/neondb?sslmode=require`).
3. Set `DATABASE_URL` in your backend environment. `backend/database.py` automatically normalizes `postgres://` and creates tables on startup via `init_db()`.

### Option B: Supabase Free Tier
1. Create a free project at https://supabase.com.
2. Copy the Session/Transaction Pooler URI from Project Settings -> Database.
3. Set `DATABASE_URL` to that URI.

### Option C: Local Zero-Setup SQLite
Leave `DATABASE_URL=sqlite:///./workout.db` (default).

## 2. Free Backend Hosting (Render or Hugging Face Spaces)

### Option A: Render Free Web Service
1. Push repository to GitHub.
2. Create a **New Web Service** on https://render.com -> select **Free** instance type.
3. Root Directory: `.` (monorepo root)
4. Build Command: `pip install -r backend/requirements.txt`
5. Start Command: `uvicorn backend.main:app --host 0.0.0.0 --port $PORT`
6. Environment Variables:
   - `DATABASE_URL` = your Neon/Supabase URI (or omit for ephemeral SQLite)
   - `GEMINI_API_KEY` = optional Google AI Studio free-tier key
   - `GROQ_API_KEY` = optional Groq free-tier key
   - `ENABLE_WEATHER_HOOK` = `true`

### Option B: Hugging Face Spaces (Docker SDK, Free CPU Basic)
1. Create a new Space -> **Docker** -> **CPU basic (free)**.
2. Add a root `Dockerfile` running `uvicorn backend.main:app --host 0.0.0.0 --port 7860` with `pip install -r backend/requirements.txt`.
3. Add `DATABASE_URL`, `GEMINI_API_KEY`, and `GROQ_API_KEY` in Space Secrets.

## 3. Mobile Client & LAN Phone Testing (12:30 PM Pre-Bath / Lunch Flow)

### Local LAN Wi-Fi / Hotspot Testing (Zero Hosting Needed)
1. Start FastAPI bound to all interfaces on your PC:
   ```bash
   uvicorn backend.main:app --host 0.0.0.0 --port 8000
   ```
2. Find your PC's LAN IP (`ipconfig` on Windows, e.g., `192.168.1.42`).
3. Ensure Windows Firewall allows inbound TCP port `8000` on Private networks.
4. Start Expo with `EXPO_PUBLIC_API_URL` pointing to your PC's LAN IP:
   ```bash
   cd mobile
   npm install
   $env:EXPO_PUBLIC_API_URL="http://192.168.1.42:8000"; npx expo start --lan
   ```
5. Open **Expo Go** on your phone (same Wi-Fi or PC hotspot) and scan the QR code, then complete the Fresh Setup onboarding screen (entering your own schedule, space, weather threshold, and optional LAN URL). If the PC server is offline, the mobile app queues feedback in `AsyncStorage` and flushes idempotently once `/health` recovers.

### Custom Expo Dev Client (Native TFLite MoveNet Frame Processor)
1. Download the free Apache-2.0 MoveNet SinglePose Lightning int8 `.tflite` file into `mobile/assets/models/movenet_singlepose_lightning.tflite` (see `mobile/assets/models/README.md`).
2. Run `cd mobile && npx expo prebuild` and build locally via Android Studio / Xcode or free EAS Build (`npx eas build --profile development --platform android`).

### Cloud-Connected Expo Testing
```bash
cd mobile
npm install
EXPO_PUBLIC_API_URL=https://your-render-or-hf-url.onrender.com npx expo start
```
