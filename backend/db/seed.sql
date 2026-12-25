-- Seed script for KRIKBUZZ LIVE demo match
-- Admin accounts should be created via `npm run seed` using ADMIN_EMAIL / ADMIN_PASSWORD env vars
-- so no plaintext credentials are ever committed to source control.

INSERT INTO matches (id, team_a, team_b, status, current_innings, overs_limit, toss_winner, toss_decision)
VALUES ('demo', 'India', 'Australia', 'live', 1, 20, 'India', 'bat')
ON CONFLICT (id) DO NOTHING;
