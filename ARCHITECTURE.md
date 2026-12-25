# KRIKBUZZ LIVE — System Architecture

## Overview

KRIKBUZZ LIVE is a decoupled full-stack real-time cricket platform built with a React/Vite frontend, a Node.js/Express/Socket.IO backend, PostgreSQL persistence, and Groq AI integration with deterministic safety fallbacks.

## Architecture Diagram

```mermaid
flowchart LR
    subgraph Clients["Clients (Desktop & Mobile)"]
        Fans["50+ Fan Browsers\nReact + Vite + Tailwind"]
        Admin["Admin Console\nRBAC Protected"]
    end

    subgraph Backend["Node.js / Express / TypeScript Backend"]
        REST["REST API Layer\nHelmet, CORS, Zod, Rate Limits"]
        AUTH["JWT & RBAC Middleware\nbcryptjs"]
        SIM["Match Simulator\n~3s tick, Seeded PRNG"]
        WS["Socket.IO Hub\nRoom Broadcast + Replay"]
        PRED["Prediction Scorer\nExact 10 / Adj 3 / Miss 0"]
        CHAT["Chat Service\n5 msgs / 10s + Sanitizer"]
        AI["AI Service\nGroq API + Fallbacks"]
    end

    subgraph Data["Persistence & External AI"]
        PG[("PostgreSQL\nNeon / Supabase")]
        GROQ["Groq LLM API\nllama-3.1-8b-instant"]
    end

    Fans -->|HTTPS REST| REST
    Fans <-->|WebSocket| WS
    Admin -->|HTTPS + JWT Admin| REST
    REST --> AUTH
    REST --> PRED
    REST --> CHAT
    REST --> AI
    SIM -->|Tx: Insert ball & score over| PG
    SIM -->|Immediate emit| WS
    SIM -.->|Async non-blocking| AI
    PRED --> PG
    CHAT --> AI
    CHAT --> PG
    WS -->|Missed-event replay| PG
    AI --> GROQ
```

## Real-Time Delivery & Reconnection Replay Flow

```mermaid
sequenceDiagram
    participant Sim as Match Simulator
    participant DB as PostgreSQL
    participant IO as Socket.IO Hub
    participant C as Fan Client

    Sim->>DB: BEGIN -> INSERT ball(seq=N) -> Score over if legal ball 6 -> COMMIT
    Sim->>IO: Broadcast ball:new(seq=N) + match:state
    IO-->>C: Deliver ball:new (< 1s)
    Note over Sim,DB: Non-blocking Groq commentary upgrade runs async
    Sim-->>AI: Generate commentary from verified facts
    AI-->>DB: UPDATE balls SET commentary
    IO-->>C: Emit ball:commentary(seq=N)

    Note over C,IO: Network drop while balls N+1..N+3 occur
    C->>IO: Reconnect (lastSeq=N)
    IO->>DB: SELECT * FROM balls WHERE seq > N ORDER BY seq ASC
    DB-->>IO: [N+1, N+2, N+3]
    IO-->>C: Emit balls:replay (ordered, deduplicated by seq)
```

## Key Design Decisions

1. **Zero-block AI commentary**: Deliveries are persisted and broadcast immediately with deterministic fact-based commentary. Groq AI upgrades commentary asynchronously and updates clients via `ball:commentary` if available.
2. **Strict sequence integrity**: `(match_id, seq)` carries a `UNIQUE` constraint in PostgreSQL. Reconnecting clients send `lastSeq` and receive strictly ordered missed deliveries; clients deduplicate by `seq`.
3. **Database-grounded AI assistant**: `POST /api/ask` compiles verified batting, bowling, innings, and scoring summaries directly from PostgreSQL before invoking Groq. Unsupported questions are politely refused.
4. **Dual-layer chat moderation**: Messages pass HTML sanitization, sliding-window rate limiting (`5 messages / 10 seconds -> HTTP 429`), fast baseline safety checks, and Groq AI moderation (`HTTP 422` when blocked).
5. **Server-side RBAC**: Public signup always assigns the `fan` role. Admin endpoints verify both the JWT signature and the user's persisted database role on every request.
6. **Continuous demo loop**: In live mode, completing a two-innings T20 match records the result summary, pauses briefly, and starts a fresh cycle automatically.
