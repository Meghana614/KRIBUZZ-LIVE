# KRIKBUZZ LIVE — REST & WebSocket API Reference

Base URL: `http://localhost:4000` (local) or your deployed backend URL.

Authentication header for protected routes:
```http
Authorization: Bearer <jwt_token>
```

---

## Health

### `GET /api/health`
Returns server status, database connectivity, latency, connected Socket.IO clients, simulator state, and AI configuration status.

---

## Authentication

### `POST /api/auth/signup`
Public signup always creates a `fan` user with a bcrypt-hashed password.
```json
{ "name": "Aarav Sharma", "email": "aarav@example.com", "password": "Password123!" }
```
- `201 Created`: `{ user, token }`
- `400 Bad Request`: validation failure
- `409 Conflict`: email already exists

### `POST /api/auth/login`
```json
{ "email": "aarav@example.com", "password": "Password123!" }
```
- `200 OK`: `{ user, token }`
- `401 Unauthorized`: invalid credentials

### `GET /api/auth/me` *(Auth required)*
Returns the authenticated user's profile.

---

## Matches

### `GET /api/matches`
Lists all matches with full computed scorecards and active crease state.

### `GET /api/matches/:id`
Returns detailed state for match `:id` (default live demo match: `demo`), including innings 1 & 2 summaries, batting/bowling tables, over-by-over breakdown, target/RRR, and `nextPredictableOver`.

### `GET /api/matches/:id/balls?since=0&limit=500`
Returns deliveries with `seq > since` ordered strictly ascending by `seq`. Used for reconnection catch-up and history loading.

---

## Predictions & Leaderboard

### `POST /api/predictions` *(Auth required)*
```json
{ "matchId": "demo", "innings": 1, "overNo": 2, "bucket": "6-10" }
```
Valid buckets: `"0-5"`, `"6-10"`, `"11+"`.
- `201 Created`: `{ prediction }`
- `409 Conflict` (`DUPLICATE_PREDICTION`): user already predicted this over
- `409 Conflict` (`PREDICTION_LOCKED`): over has already started

Scoring: Exact `+10`, Adjacent `+3`, Opposite `+0`.

### `GET /api/predictions/me?matchId=demo` *(Auth required)*
Returns the signed-in user's prediction history and total points.

### `GET /api/leaderboard?matchId=demo&limit=50`
Returns ranked fan standings (`rank`, `user_id`, `name`, `total_points`, `exact_hits`, `adjacent_hits`, `scored_predictions`, `accuracy_pct`).

---

## Fan Chat

### `GET /api/chat?matchId=demo&limit=100`
Returns approved chat messages chronologically.

### `POST /api/chat` *(Auth required)*
```json
{ "matchId": "demo", "message": "Great cover drive!" }
```
- `201 Created`: `{ message, moderation }`
- `400 Bad Request`: empty or > 300 characters
- `422 Unprocessable Entity` (`MESSAGE_MODERATED`): blocked by Groq AI / fallback moderation
- `429 Too Many Requests` (`CHAT_RATE_LIMITED`): exceeded 5 messages per 10 seconds

---

## Ask the Match AI

### `POST /api/ask`
Rate limited (20 requests/min per user/IP).
```json
{ "matchId": "demo", "question": "Who is the highest scorer?" }
```
- `200 OK`: `{ matchId, question, answer, supported, source, context, answeredAt }`

---

## Admin *(Admin role required)*

### `GET /api/admin/status`
Returns simulator status, connected Socket.IO count, Groq configuration state, aggregate DB counts, and live match summary.

### `GET /api/admin/users`
Returns registered users with prediction count, total points, and chat message count.

### `POST /api/admin/simulate`
```json
{ "action": "start" | "stop" | "reset" | "step", "intervalMs": 3000, "oversLimit": 20 }
```

---

## Socket.IO Events

Connect with optional query parameters: `?matchId=demo&lastSeq=<number>`.

### Client → Server
- `match:join`: `{ matchId, lastSeq }`
- `balls:sync`: `{ matchId, since }`

### Server → Client
- `match:state`: full `MatchDetail` snapshot
- `ball:new`: `{ matchId, ball, seq }`
- `ball:commentary`: `{ matchId, seq, commentary }`
- `balls:replay`: `{ matchId, since, balls }`
- `leaderboard:updated`: `{ matchId, leaderboard }`
- `chat:message`: `PublicChatMessage`
- `simulator:status`: `{ running, matchId, intervalMs, lastSeq, status }`
