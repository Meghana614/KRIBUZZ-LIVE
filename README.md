# KRIKBUZZ LIVE — AI Powered Live Cricket Match Centre

A complete, production-ready full-stack real-time cricket platform built from scratch for the **AccioJob India AI Open Full Stack Developer Challenge**.

## Key Features

- **Continuous Live Match Centre (`demo`)**: Two-innings T20 India vs Australia simulator generating a delivery every ~3 seconds, handling legal balls, wides, no-balls, byes, leg-byes, boundaries, wickets, strike rotation, bowler rotation, and innings transitions.
- **Reliable Real-Time Sync (Socket.IO)**: Broadcasts every delivery to 50+ simultaneous clients under 1 second with unique monotonic sequence numbers, reconnection replay (`seq > lastSeq`), ordering guarantees, and duplicate suppression.
- **Over Prediction Engine & Live Leaderboard**: Predict `0–5`, `6–10`, or `11+` runs before each over begins. Automatic locking when an over starts, duplicate rejection, and instant scoring (`+10` exact, `+3` adjacent, `0` miss).
- **AI-Moderated Fan Chat**: Real-time fan discussion with HTML sanitization, sliding-window rate limiting (`5 messages / 10s → HTTP 429`), and Groq AI moderation (`HTTP 422`) with safe deterministic fallback.
- **Non-Blocking AI Commentary**: Instant delivery broadcast paired with background Groq AI commentary enhancement and grounded fallback commentary.
- **Ask the Match AI Assistant**: Conversational assistant grounded strictly in verified PostgreSQL match statistics. Refuses unsupported questions and never invents data.
- **JWT Auth & Role-Based Access Control**: bcrypt password hashing, server-verified JWTs, `fan` and `admin` roles, protected routes, and a full Admin Operations Console.
- **12 Responsive Pages**: Landing, Sign Up, Login, Fan Dashboard, Live Match Centre, Predictions, Leaderboard, Fan Chat, Ask the Match AI, Admin Console, Profile, and 404.

## Technology Stack

| Layer | Technologies |
|-------|-------------|
| Frontend | React 18, Vite 6, TypeScript, Tailwind CSS v4, Recharts, Lucide React, Socket.IO Client |
| Backend | Node.js 20+, Express, TypeScript, Socket.IO, Zod, Helmet, bcryptjs, jsonwebtoken |
| Database | PostgreSQL 14+ (Neon / Supabase / Local PG; PGlite for zero-config test runs) |
| AI | Groq API (`llama-3.1-8b-instant`) with deterministic grounded fallbacks |
| Testing | Vitest, Supertest, Socket.IO Client 50-client load test |

## Project Structure

```text
krikbuzz-live/
├── backend/          # Express + Socket.IO + PostgreSQL + Groq AI + Vitest suite
│   ├── db/           # schema.sql, seed.sql, migrations/001_init.sql
│   ├── src/          # config, db, middleware, services, routes, utils
│   ├── tests/        # auth, match, prediction, chat, ai, realtime (50-client)
│   └── Dockerfile
├── frontend/         # React + Vite + Tailwind CSS v4 + Recharts
│   ├── src/          # components, context, lib, pages, types
│   └── vercel.json
├── ARCHITECTURE.md
├── DATABASE.md
├── API.md
├── render.yaml
└── .env.example
```

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js 20+
- PostgreSQL database (free tier on [Neon](https://neon.tech) or [Supabase](https://supabase.com), or local PostgreSQL)
- Optional: free [Groq API key](https://console.groq.com) (platform gracefully runs in fallback mode if omitted)

### 2. Install Dependencies
```bash
npm --prefix backend install
npm --prefix frontend install
```

### 3. Configure Environment Variables
Copy `.env.example` into `backend/.env` and set your credentials:
```env
PORT=4000
NODE_ENV=development
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/krikbuzz_live?sslmode=require
JWT_SECRET=your_long_random_secret_at_least_32_characters
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=llama-3.1-8b-instant
CLIENT_ORIGIN=http://localhost:5173
SIMULATOR_INTERVAL_MS=3000
SIMULATOR_AUTOSTART=true
ADMIN_NAME=Match Admin
ADMIN_EMAIL=admin@krikbuzz.live
ADMIN_PASSWORD=your_secure_admin_password
```

### 4. Run Database Migrations & Seed Admin
```bash
npm run migrate
npm run seed
```

### 5. Run Backend & Frontend
Terminal 1 (Backend):
```bash
npm run dev:backend
```

Terminal 2 (Frontend — proxies `/api` and `/socket.io` to `http://localhost:4000`):
```bash
npm run dev:frontend
```

Open `http://localhost:5173` in your browser.

## Automated Testing

```bash
npm test
```

To run tests against a real external PostgreSQL instance instead of in-process PGlite:
```bash
TEST_DATABASE_URL=postgresql://... npm test
```

Run only the 50-client WebSocket load & reconnection replay test:
```bash
npm run test:load
```

## Production Build

```bash
npm run build
```

## Deployment Guide (Free Tier)

### 1. Database (Neon or Supabase)
1. Create a free PostgreSQL project on Neon or Supabase.
2. Copy the connection string (`DATABASE_URL`).
3. Run `npm --prefix backend run migrate` and `npm --prefix backend run seed` with `DATABASE_URL` and `ADMIN_PASSWORD` set.

### 2. Backend (Render / Railway / Fly.io — WebSocket Compatible)
Using the included [`render.yaml`](render.yaml):
1. Push repository to GitHub.
2. Create a new Render Web Service (or Blueprint) pointing to `backend/`.
3. Set environment variables: `DATABASE_URL`, `JWT_SECRET`, `GROQ_API_KEY`, `CLIENT_ORIGIN` (your Vercel URL), `ADMIN_PASSWORD`.
4. Verify `GET https://<your-backend>/api/health`.

### 3. Frontend (Vercel)
1. Import repository on Vercel with Root Directory set to `frontend`.
2. Build Command: `npm run build`, Output Directory: `dist`.
3. Set Environment Variables:
   - `VITE_API_URL=https://<your-backend-url>`
   - `VITE_WS_URL=https://<your-backend-url>`
4. Deploy — SPA rewrites are preconfigured in `frontend/vercel.json`.

### Free-Tier Limitations Note
- Render free web services spin down after ~15 minutes of inactivity; the continuous demo simulator pauses during sleep and resumes automatically when the service wakes (persisted PostgreSQL data is retained).
- Neon/Supabase free tiers enforce storage and compute-hour quotas suitable for demos and evaluations.
- Groq free tier applies request-per-minute limits; KRIKBUZZ LIVE handles rate limits and outages transparently via safe deterministic fallbacks.

## Documentation
- [ARCHITECTURE.md](ARCHITECTURE.md) — System & sequence diagrams, design choices
- [DATABASE.md](DATABASE.md) — ERD, schema, indexes, migrations
- [API.md](API.md) — REST & Socket.IO API contracts
