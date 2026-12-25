# KRIKBUZZ LIVE — Database Schema

PostgreSQL 14+ schema (compatible with Neon, Supabase, local PostgreSQL, and PGlite for automated testing).

Source files:
- [`backend/db/schema.sql`](backend/db/schema.sql)
- [`backend/db/migrations/001_init.sql`](backend/db/migrations/001_init.sql)
- [`backend/db/seed.sql`](backend/db/seed.sql)

## Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ PREDICTIONS : submits
    USERS ||--o{ CHAT : posts
    MATCHES ||--o{ BALLS : contains
    MATCHES ||--o{ PREDICTIONS : scopes
    MATCHES ||--o{ CHAT : hosts

    USERS {
        uuid id PK
        varchar name
        varchar email UK
        text password_hash
        varchar role "fan | admin"
        timestamptz created_at
    }

    MATCHES {
        varchar id PK "e.g. demo"
        varchar team_a
        varchar team_b
        varchar status "live | paused | completed"
        int current_innings "1 | 2"
        int overs_limit "default 20"
        varchar toss_winner
        varchar toss_decision
        text result_summary
        timestamptz created_at
        timestamptz updated_at
    }

    BALLS {
        bigserial id PK
        varchar match_id FK
        int seq UK "per match_id"
        int innings "1 | 2"
        int over_no "1..overs_limit"
        int ball_no "1..6"
        varchar batter
        varchar non_striker
        varchar bowler
        int runs
        int extras
        varchar extra_type "wide | no_ball | bye | leg_bye"
        boolean wicket
        varchar dismissal_type
        varchar dismissed_batter
        boolean legal
        text commentary
        timestamptz created_at
    }

    PREDICTIONS {
        uuid id PK
        varchar match_id FK
        uuid user_id FK
        int innings "1 | 2"
        int over_no
        varchar bucket "0-5 | 6-10 | 11+"
        int actual_runs
        int points "0 | 3 | 10"
        boolean scored
        timestamptz created_at
    }

    CHAT {
        bigserial id PK
        varchar match_id FK
        uuid user_id FK
        varchar message "max 300 chars"
        varchar moderation_status "approved | flagged"
        timestamptz created_at
    }
```

## Constraints & Indexes

- **`users`**: Unique email index on `LOWER(email)`, role check constraint `role IN ('fan', 'admin')`.
- **`balls`**: Unique constraint `uq_balls_match_seq (match_id, seq)` guarantees no duplicate deliveries. Indexed on `(match_id, seq ASC)` for fast reconnection replay and `(match_id, innings, over_no)` for instant over scoring.
- **`predictions`**: Unique constraint `uq_predictions_user_over (match_id, user_id, innings, over_no)` guarantees one prediction per fan per over. Bucket check `IN ('0-5', '6-10', '11+')`.
- **`chat`**: Indexed on `(match_id, created_at DESC)` and `(user_id, created_at DESC)`.

## Migrations & Seeding

```bash
# Run schema migration & ensure 'demo' match exists
npm --prefix backend run migrate

# Seed admin account from ADMIN_EMAIL / ADMIN_PASSWORD env vars
npm --prefix backend run seed
```
