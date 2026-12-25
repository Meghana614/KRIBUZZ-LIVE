import { getDb, type DbClient } from '../db/pool.js';
import type { BallRow, MatchRow, PredictionBucket, PredictionRow } from '../db/types.js';
import { ApiError } from '../middleware/error.js';

const BUCKET_ORDER: PredictionBucket[] = ['0-5', '6-10', '11+'];

export function getBucketForRuns(totalRuns: number): PredictionBucket {
  if (totalRuns <= 5) return '0-5';
  if (totalRuns <= 10) return '6-10';
  return '11+';
}

export function scorePrediction(predicted: PredictionBucket, actualRuns: number): number {
  const actualBucket = getBucketForRuns(actualRuns);
  const diff = Math.abs(BUCKET_ORDER.indexOf(predicted) - BUCKET_ORDER.indexOf(actualBucket));
  if (diff === 0) return 10; // Exact
  if (diff === 1) return 3;  // Adjacent
  return 0;                  // Incorrect
}

export interface PredictionBadge {
  id: string;
  label: string;
  tone: 'emerald' | 'amber' | 'sky' | 'rose';
}

export function computeStreaksAndBadges(
  userPredictions: Array<{ scored: boolean; points: number; innings: number; over_no: number }>,
): { currentStreak: number; bestStreak: number; badges: PredictionBadge[] } {
  const scoredOrdered = [...userPredictions]
    .filter((p) => p.scored)
    .sort((a, b) => a.innings - b.innings || a.over_no - b.over_no);

  let bestStreak = 0;
  let running = 0;
  let exactHits = 0;
  let hitCount = 0;

  for (const p of scoredOrdered) {
    if (p.points > 0) {
      running += 1;
      hitCount += 1;
      if (p.points === 10) exactHits += 1;
      if (running > bestStreak) bestStreak = running;
    } else {
      running = 0;
    }
  }

  const currentStreak = running;
  const totalPreds = userPredictions.length;
  const accuracy = scoredOrdered.length > 0 ? (hitCount * 100) / scoredOrdered.length : 0;

  const badges: PredictionBadge[] = [];
  if (exactHits >= 3) {
    badges.push({ id: 'oracle', label: 'Oracle', tone: 'amber' });
  }
  if (currentStreak >= 3) {
    badges.push({ id: 'hot_streak', label: `${currentStreak}x Streak`, tone: 'rose' });
  } else if (bestStreak >= 3) {
    badges.push({ id: 'streak_master', label: 'Streak Master', tone: 'rose' });
  }
  if (scoredOrdered.length >= 2 && accuracy >= 70) {
    badges.push({ id: 'sharp_eye', label: 'Sharp Eye', tone: 'emerald' });
  }
  if (totalPreds >= 5) {
    badges.push({ id: 'regular', label: 'Match Regular', tone: 'sky' });
  } else if (hitCount >= 1 && badges.length === 0) {
    badges.push({ id: 'first_call', label: 'First Hit', tone: 'emerald' });
  }

  return { currentStreak, bestStreak, badges };
}

export async function submitPrediction(input: {
  matchId: string;
  userId: string;
  innings?: 1 | 2;
  overNo: number;
  bucket: PredictionBucket;
}): Promise<PredictionRow> {
  const db = getDb();

  const matchRes = await db.query<MatchRow>('SELECT * FROM matches WHERE id = $1', [input.matchId]);
  if (matchRes.rows.length === 0) {
    throw new ApiError(404, `Match '${input.matchId}' not found.`, 'MATCH_NOT_FOUND');
  }
  const match = matchRes.rows[0];

  if (match.status === 'completed') {
    throw new ApiError(409, 'Match is already completed. Predictions are closed.', 'PREDICTION_CLOSED');
  }

  const innings = (input.innings ?? Number(match.current_innings)) as 1 | 2;
  if (innings < Number(match.current_innings)) {
    throw new ApiError(409, 'Cannot predict for a previous innings.', 'PREDICTION_LOCKED');
  }

  if (input.overNo < 1 || input.overNo > Number(match.overs_limit)) {
    throw new ApiError(400, `Over number must be between 1 and ${match.overs_limit}.`, 'INVALID_OVER');
  }

  const startedCheck = await db.query<{ cnt: string }>(
    `SELECT COUNT(*)::int AS cnt FROM balls
     WHERE match_id = $1 AND innings = $2 AND over_no = $3`,
    [input.matchId, innings, input.overNo],
  );
  if (Number(startedCheck.rows[0]?.cnt ?? 0) > 0) {
    throw new ApiError(
      409,
      `Predictions for innings ${innings}, over ${input.overNo} are locked because the over has already started.`,
      'PREDICTION_LOCKED',
    );
  }

  const dupCheck = await db.query<{ id: string }>(
    `SELECT id FROM predictions
     WHERE match_id = $1 AND user_id = $2 AND innings = $3 AND over_no = $4`,
    [input.matchId, input.userId, innings, input.overNo],
  );
  if (dupCheck.rows.length > 0) {
    throw new ApiError(
      409,
      `You already submitted a prediction for innings ${innings}, over ${input.overNo}.`,
      'DUPLICATE_PREDICTION',
    );
  }

  const { rows } = await db.query<PredictionRow>(
    `INSERT INTO predictions (match_id, user_id, innings, over_no, bucket, points, scored)
     VALUES ($1, $2, $3, $4, $5, 0, FALSE)
     RETURNING *`,
    [input.matchId, input.userId, innings, input.overNo, input.bucket],
  );

  const row = rows[0];
  return {
    ...row,
    innings: Number(row.innings) as 1 | 2,
    over_no: Number(row.over_no),
    actual_runs: row.actual_runs === null ? null : Number(row.actual_runs),
    points: Number(row.points),
    created_at: new Date(row.created_at).toISOString(),
  };
}

export async function scoreOverPredictions(
  matchId: string,
  innings: 1 | 2,
  overNo: number,
  client?: DbClient,
): Promise<{ scoredCount: number; actualRuns: number; actualBucket: PredictionBucket }> {
  const executor = client ?? getDb();

  const ballsRes = await executor.query<Pick<BallRow, 'runs' | 'extras'>>(
    `SELECT runs, extras FROM balls
     WHERE match_id = $1 AND innings = $2 AND over_no = $3`,
    [matchId, innings, overNo],
  );

  const actualRuns = ballsRes.rows.reduce((sum, b) => sum + Number(b.runs) + Number(b.extras), 0);
  const actualBucket = getBucketForRuns(actualRuns);

  const pendingRes = await executor.query<PredictionRow>(
    `SELECT id, bucket FROM predictions
     WHERE match_id = $1 AND innings = $2 AND over_no = $3 AND scored = FALSE`,
    [matchId, innings, overNo],
  );

  let scoredCount = 0;
  for (const pred of pendingRes.rows) {
    const pts = scorePrediction(pred.bucket, actualRuns);
    await executor.query(
      `UPDATE predictions
       SET actual_runs = $1, points = $2, scored = TRUE
       WHERE id = $3`,
      [actualRuns, pts, pred.id],
    );
    scoredCount += 1;
  }

  return { scoredCount, actualRuns, actualBucket };
}

export async function getUserPredictions(userId: string, matchId = 'demo'): Promise<PredictionRow[]> {
  const db = getDb();
  const { rows } = await db.query<PredictionRow>(
    `SELECT * FROM predictions
     WHERE user_id = $1 AND match_id = $2
     ORDER BY innings DESC, over_no DESC, created_at DESC`,
    [userId, matchId],
  );
  return rows.map((r) => ({
    ...r,
    innings: Number(r.innings) as 1 | 2,
    over_no: Number(r.over_no),
    actual_runs: r.actual_runs === null ? null : Number(r.actual_runs),
    points: Number(r.points),
    created_at: new Date(r.created_at).toISOString(),
  }));
}

export interface LeaderboardEntry {
  rank: number;
  user_id: string;
  name: string;
  total_points: number;
  total_predictions: number;
  scored_predictions: number;
  exact_hits: number;
  adjacent_hits: number;
  accuracy_pct: number;
  current_streak: number;
  best_streak: number;
  badges: PredictionBadge[];
}

export async function getLeaderboard(matchId = 'demo', limit = 50): Promise<LeaderboardEntry[]> {
  const db = getDb();
  const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));

  const { rows } = await db.query<{
    user_id: string;
    name: string;
    total_points: string;
    total_predictions: string;
    scored_predictions: string;
    exact_hits: string;
    adjacent_hits: string;
  }>(
    `SELECT
       u.id AS user_id,
       u.name,
       COALESCE(SUM(p.points), 0)::int AS total_points,
       COUNT(p.id)::int AS total_predictions,
       COUNT(p.id) FILTER (WHERE p.scored = TRUE)::int AS scored_predictions,
       COUNT(p.id) FILTER (WHERE p.scored = TRUE AND p.points = 10)::int AS exact_hits,
       COUNT(p.id) FILTER (WHERE p.scored = TRUE AND p.points = 3)::int AS adjacent_hits
     FROM users u
     INNER JOIN predictions p ON p.user_id = u.id AND p.match_id = $1
     GROUP BY u.id, u.name
     ORDER BY total_points DESC, exact_hits DESC, adjacent_hits DESC, u.name ASC
     LIMIT $2`,
    [matchId, safeLimit],
  );

  // Fetch prediction rows to compute streaks & badges per user in one query
  const predRowsRes = await db.query<{
    user_id: string;
    innings: number;
    over_no: number;
    points: number;
    scored: boolean;
  }>(
    `SELECT user_id, innings, over_no, points, scored
     FROM predictions
     WHERE match_id = $1
     ORDER BY innings ASC, over_no ASC`,
    [matchId],
  );

  const byUser = new Map<string, Array<{ innings: number; over_no: number; points: number; scored: boolean }>>();
  for (const pr of predRowsRes.rows) {
    const arr = byUser.get(pr.user_id) ?? [];
    arr.push({
      innings: Number(pr.innings),
      over_no: Number(pr.over_no),
      points: Number(pr.points),
      scored: Boolean(pr.scored),
    });
    byUser.set(pr.user_id, arr);
  }

  return rows.map((r, idx) => {
    const scored = Number(r.scored_predictions);
    const exact = Number(r.exact_hits);
    const adjacent = Number(r.adjacent_hits);
    const { currentStreak, bestStreak, badges } = computeStreaksAndBadges(byUser.get(r.user_id) ?? []);
    return {
      rank: idx + 1,
      user_id: r.user_id,
      name: r.name,
      total_points: Number(r.total_points),
      total_predictions: Number(r.total_predictions),
      scored_predictions: scored,
      exact_hits: exact,
      adjacent_hits: adjacent,
      accuracy_pct: scored > 0 ? Number((((exact + adjacent) * 100) / scored).toFixed(1)) : 0,
      current_streak: currentStreak,
      best_streak: bestStreak,
      badges,
    };
  });
}
