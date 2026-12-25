-- KRIKBUZZ LIVE – PostgreSQL Database Schema
-- Compatible with PostgreSQL 14+ (Neon, Supabase, Local PG, PGlite)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'fan' CHECK (role IN ('fan', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

-- 2. Matches table
CREATE TABLE IF NOT EXISTS matches (
  id VARCHAR(64) PRIMARY KEY,
  team_a VARCHAR(100) NOT NULL,
  team_b VARCHAR(100) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'live'
    CHECK (status IN ('scheduled', 'live', 'innings_break', 'completed', 'paused')),
  current_innings INTEGER NOT NULL DEFAULT 1 CHECK (current_innings IN (1, 2)),
  overs_limit INTEGER NOT NULL DEFAULT 20 CHECK (overs_limit BETWEEN 1 AND 50),
  toss_winner VARCHAR(100),
  toss_decision VARCHAR(20),
  result_summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Balls (ball-by-ball deliveries) table
CREATE TABLE IF NOT EXISTS balls (
  id BIGSERIAL PRIMARY KEY,
  match_id VARCHAR(64) NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  seq INTEGER NOT NULL CHECK (seq >= 1),
  innings INTEGER NOT NULL CHECK (innings IN (1, 2)),
  over_no INTEGER NOT NULL CHECK (over_no >= 1),
  ball_no INTEGER NOT NULL CHECK (ball_no >= 1),
  batter VARCHAR(100) NOT NULL,
  non_striker VARCHAR(100),
  bowler VARCHAR(100) NOT NULL,
  runs INTEGER NOT NULL DEFAULT 0 CHECK (runs >= 0),
  extras INTEGER NOT NULL DEFAULT 0 CHECK (extras >= 0),
  extra_type VARCHAR(20)
    CHECK (extra_type IS NULL OR extra_type IN ('wide', 'no_ball', 'bye', 'leg_bye')),
  wicket BOOLEAN NOT NULL DEFAULT FALSE,
  dismissal_type VARCHAR(40),
  dismissed_batter VARCHAR(100),
  legal BOOLEAN NOT NULL DEFAULT TRUE,
  commentary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_balls_match_seq UNIQUE (match_id, seq)
);

CREATE INDEX IF NOT EXISTS idx_balls_match_seq ON balls (match_id, seq ASC);
CREATE INDEX IF NOT EXISTS idx_balls_match_innings_over ON balls (match_id, innings, over_no);
CREATE INDEX IF NOT EXISTS idx_balls_match_batter ON balls (match_id, batter);
CREATE INDEX IF NOT EXISTS idx_balls_match_bowler ON balls (match_id, bowler);

-- 4. Predictions table
CREATE TABLE IF NOT EXISTS predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id VARCHAR(64) NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  innings INTEGER NOT NULL CHECK (innings IN (1, 2)),
  over_no INTEGER NOT NULL CHECK (over_no >= 1),
  bucket VARCHAR(16) NOT NULL CHECK (bucket IN ('0-5', '6-10', '11+')),
  actual_runs INTEGER,
  points INTEGER NOT NULL DEFAULT 0,
  scored BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_predictions_user_over UNIQUE (match_id, user_id, innings, over_no)
);

CREATE INDEX IF NOT EXISTS idx_predictions_match_over ON predictions (match_id, innings, over_no);
CREATE INDEX IF NOT EXISTS idx_predictions_user ON predictions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_predictions_scored ON predictions (match_id, scored);

-- 5. Chat table
CREATE TABLE IF NOT EXISTS chat (
  id BIGSERIAL PRIMARY KEY,
  match_id VARCHAR(64) NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message VARCHAR(300) NOT NULL,
  moderation_status VARCHAR(20) NOT NULL DEFAULT 'approved'
    CHECK (moderation_status IN ('approved', 'flagged')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_match_created ON chat (match_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_user_created ON chat (user_id, created_at DESC);
