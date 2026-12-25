import { getDb } from '../db/pool.js';
import type { BallRow, ExtraType, MatchRow } from '../db/types.js';
import { logger } from '../utils/logger.js';
import { buildFallbackCommentary, generateAiCommentary } from './aiService.js';
import { getInningsTeams, getMatchDetail } from './matchService.js';
import { getLeaderboard, scoreOverPredictions } from './predictionService.js';
import {
  broadcastBall,
  broadcastCommentaryUpdate,
  broadcastLeaderboard,
  broadcastSimulatorStatus,
} from './socketService.js';

const LINEUPS: Record<string, string[]> = {
  India: [
    'Rohit Sharma',
    'Yashasvi Jaiswal',
    'Virat Kohli',
    'Suryakumar Yadav',
    'Rishabh Pant',
    'Hardik Pandya',
    'Ravindra Jadeja',
    'Axar Patel',
    'Kuldeep Yadav',
    'Jasprit Bumrah',
    'Arshdeep Singh',
  ],
  Australia: [
    'Travis Head',
    'David Warner',
    'Mitchell Marsh',
    'Steve Smith',
    'Glenn Maxwell',
    'Marcus Stoinis',
    'Alex Carey',
    'Pat Cummins',
    'Mitchell Starc',
    'Adam Zampa',
    'Josh Hazlewood',
  ],
};

const BOWLERS: Record<string, string[]> = {
  India: ['Jasprit Bumrah', 'Arshdeep Singh', 'Hardik Pandya', 'Kuldeep Yadav', 'Ravindra Jadeja', 'Axar Patel'],
  Australia: ['Mitchell Starc', 'Josh Hazlewood', 'Pat Cummins', 'Adam Zampa', 'Glenn Maxwell', 'Marcus Stoinis'],
};

const DISMISSALS = ['caught', 'bowled', 'lbw', 'run out'];

// Deterministic Mulberry32 PRNG so tests and replays stay reproducible yet varied.
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface SimulatorOutcome {
  runs: number;
  extras: number;
  extraType: ExtraType;
  wicket: boolean;
  dismissalType: string | null;
  legal: boolean;
}

function generateOutcome(rng: () => number, isPowerplay: boolean, isDeath: boolean): SimulatorOutcome {
  const r = rng();

  // Extras: ~6% wide, ~2% no-ball, ~2% leg bye / bye
  if (r < 0.055) {
    return { runs: 0, extras: 1, extraType: 'wide', wicket: false, dismissalType: null, legal: false };
  }
  if (r < 0.075) {
    const batRuns = rng() < 0.25 ? 4 : rng() < 0.5 ? 1 : 0;
    return { runs: batRuns, extras: 1, extraType: 'no_ball', wicket: false, dismissalType: null, legal: false };
  }
  if (r < 0.09) {
    return { runs: 0, extras: 1, extraType: 'leg_bye', wicket: false, dismissalType: null, legal: true };
  }
  if (r < 0.098) {
    return { runs: 0, extras: 1, extraType: 'bye', wicket: false, dismissalType: null, legal: true };
  }

  // Wicket chance: ~5.5% (slightly higher in death overs)
  const wicketThreshold = isDeath ? 0.16 : 0.148;
  if (r < wicketThreshold) {
    const dismissalType = DISMISSALS[Math.floor(rng() * DISMISSALS.length)];
    return { runs: 0, extras: 0, extraType: null, wicket: true, dismissalType, legal: true };
  }

  // Scoring shots
  const s = rng();
  if (isDeath) {
    if (s < 0.22) return { runs: 0, extras: 0, extraType: null, wicket: false, dismissalType: null, legal: true };
    if (s < 0.52) return { runs: 1, extras: 0, extraType: null, wicket: false, dismissalType: null, legal: true };
    if (s < 0.68) return { runs: 2, extras: 0, extraType: null, wicket: false, dismissalType: null, legal: true };
    if (s < 0.72) return { runs: 3, extras: 0, extraType: null, wicket: false, dismissalType: null, legal: true };
    if (s < 0.87) return { runs: 4, extras: 0, extraType: null, wicket: false, dismissalType: null, legal: true };
    return { runs: 6, extras: 0, extraType: null, wicket: false, dismissalType: null, legal: true };
  }

  if (isPowerplay) {
    if (s < 0.30) return { runs: 0, extras: 0, extraType: null, wicket: false, dismissalType: null, legal: true };
    if (s < 0.62) return { runs: 1, extras: 0, extraType: null, wicket: false, dismissalType: null, legal: true };
    if (s < 0.74) return { runs: 2, extras: 0, extraType: null, wicket: false, dismissalType: null, legal: true };
    if (s < 0.76) return { runs: 3, extras: 0, extraType: null, wicket: false, dismissalType: null, legal: true };
    if (s < 0.91) return { runs: 4, extras: 0, extraType: null, wicket: false, dismissalType: null, legal: true };
    return { runs: 6, extras: 0, extraType: null, wicket: false, dismissalType: null, legal: true };
  }

  // Middle overs
  if (s < 0.28) return { runs: 0, extras: 0, extraType: null, wicket: false, dismissalType: null, legal: true };
  if (s < 0.68) return { runs: 1, extras: 0, extraType: null, wicket: false, dismissalType: null, legal: true };
  if (s < 0.81) return { runs: 2, extras: 0, extraType: null, wicket: false, dismissalType: null, legal: true };
  if (s < 0.84) return { runs: 3, extras: 0, extraType: null, wicket: false, dismissalType: null, legal: true };
  if (s < 0.94) return { runs: 4, extras: 0, extraType: null, wicket: false, dismissalType: null, legal: true };
  return { runs: 6, extras: 0, extraType: null, wicket: false, dismissalType: null, legal: true };
}

interface ActiveInningsState {
  battingTeam: string;
  bowlingTeam: string;
  striker: string;
  nonStriker: string;
  nextBatterIndex: number;
  bowler: string;
  overNo: number;
  legalBallsInOver: number;
  ballAttemptInOver: number;
  runs: number;
  wickets: number;
  legalBalls: number;
}

export class MatchSimulator {
  private readonly matchId: string;
  private timer: NodeJS.Timeout | null = null;
  private ticking = false;
  private running = false;
  private intervalMs: number;
  private rng: () => number;
  private seed: number;
  private autoRestartOnComplete: boolean;
  private pauseUntilResetTicks = 0;

  constructor(options: { matchId?: string; intervalMs?: number; seed?: number; autoRestartOnComplete?: boolean } = {}) {
    this.matchId = options.matchId ?? 'demo';
    this.intervalMs = options.intervalMs ?? 3000;
    this.seed = options.seed ?? 42;
    this.rng = createRng(this.seed);
    this.autoRestartOnComplete = options.autoRestartOnComplete ?? true;
  }

  public isRunning(): boolean {
    return this.running;
  }

  public getIntervalMs(): number {
    return this.intervalMs;
  }

  public getMatchId(): string {
    return this.matchId;
  }

  public setIntervalMs(ms: number): void {
    this.intervalMs = Math.max(100, Math.min(60000, Math.floor(ms)));
    if (this.running) {
      this.stop();
      void this.start();
    }
  }

  public async start(intervalMs?: number): Promise<void> {
    if (intervalMs) {
      this.intervalMs = Math.max(100, Math.min(60000, Math.floor(intervalMs)));
    }
    if (this.running) return;

    const db = getDb();
    await db.query(`UPDATE matches SET status = 'live', updated_at = NOW() WHERE id = $1 AND status = 'paused'`, [
      this.matchId,
    ]);

    this.running = true;
    this.timer = setInterval(() => {
      void this.step().catch((err) => {
        logger.error('Simulator tick failed', { error: err instanceof Error ? err.message : String(err) });
      });
    }, this.intervalMs);

    const state = await this.getStatus();
    broadcastSimulatorStatus(state);
    logger.info('Match simulator started', { matchId: this.matchId, intervalMs: this.intervalMs });
  }

  public async stop(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.running = false;
    try {
      const db = getDb();
      await db.query(`UPDATE matches SET status = 'paused', updated_at = NOW() WHERE id = $1 AND status = 'live'`, [
        this.matchId,
      ]);
      const state = await this.getStatus();
      broadcastSimulatorStatus(state);
    } catch {
      // ignore if DB already closed during shutdown
    }
    logger.info('Match simulator stopped', { matchId: this.matchId });
  }

  public async reset(options: { seed?: number; oversLimit?: number } = {}): Promise<void> {
    const db = getDb();
    this.seed = options.seed ?? this.seed + 1;
    this.rng = createRng(this.seed);
    this.pauseUntilResetTicks = 0;

    await db.transaction(async (client) => {
      await client.query('DELETE FROM balls WHERE match_id = $1', [this.matchId]);
      await client.query('DELETE FROM predictions WHERE match_id = $1', [this.matchId]);
      await client.query(
        `UPDATE matches
         SET status = $2,
             current_innings = 1,
             overs_limit = COALESCE($3, overs_limit),
             result_summary = NULL,
             updated_at = NOW()
         WHERE id = $1`,
        [this.matchId, this.running ? 'live' : 'live', options.oversLimit ?? null],
      );
    });

    const detail = await getMatchDetail(this.matchId);
    broadcastLeaderboard(this.matchId, []);
    broadcastSimulatorStatus(await this.getStatus());
    const { getIo } = await import('./socketService.js');
    getIo()?.to(`match:${this.matchId}`).emit('match:state', detail);
    logger.info('Demo match reset', { matchId: this.matchId, seed: this.seed });
  }

  public async getStatus(): Promise<{
    running: boolean;
    matchId: string;
    intervalMs: number;
    lastSeq: number;
    status: string;
  }> {
    const db = getDb();
    const matchRes = await db.query<Pick<MatchRow, 'status'>>('SELECT status FROM matches WHERE id = $1', [
      this.matchId,
    ]);
    const seqRes = await db.query<{ last_seq: string | number | null }>(
      'SELECT COALESCE(MAX(seq), 0) AS last_seq FROM balls WHERE match_id = $1',
      [this.matchId],
    );
    return {
      running: this.running,
      matchId: this.matchId,
      intervalMs: this.intervalMs,
      lastSeq: Number(seqRes.rows[0]?.last_seq ?? 0),
      status: matchRes.rows[0]?.status ?? 'unknown',
    };
  }

  private deriveInningsState(match: MatchRow, innings: 1 | 2, inningsBalls: BallRow[]): ActiveInningsState {
    const { battingTeam, bowlingTeam } = getInningsTeams(match, innings);
    const batters = LINEUPS[battingTeam] ?? LINEUPS.India;
    const bowlers = BOWLERS[bowlingTeam] ?? BOWLERS.Australia;

    let striker = batters[0];
    let nonStriker = batters[1];
    let nextBatterIndex = 2;
    let overNo = 1;
    let legalBallsInOver = 0;
    let ballAttemptInOver = 0;
    let runs = 0;
    let wickets = 0;
    let legalBalls = 0;
    let bowler = bowlers[0];

    const outBatters = new Set<string>();

    for (const ball of inningsBalls) {
      runs += Number(ball.runs) + Number(ball.extras);
      if (ball.legal) {
        legalBalls += 1;
        legalBallsInOver += 1;
      }
      if (ball.wicket) {
        wickets += 1;
        outBatters.add(ball.dismissed_batter || ball.batter);
      }

      striker = ball.batter;
      nonStriker = ball.non_striker || nonStriker;
      bowler = ball.bowler;
      overNo = Number(ball.over_no);
      ballAttemptInOver = Number(ball.ball_no);

      // Update crease after delivery
      if (ball.wicket) {
        const nextBat = batters.find((name, idx) => idx >= 0 && !outBatters.has(name) && name !== nonStriker);
        nextBatterIndex = Math.min(batters.length, nextBatterIndex + 1);
        striker = nextBat ?? batters[batters.length - 1];
      } else {
        const rotRuns = ball.extra_type === 'wide' ? Math.max(0, Number(ball.extras) - 1) : Number(ball.runs);
        if (rotRuns % 2 === 1) {
          const tmp = striker;
          striker = nonStriker;
          nonStriker = tmp;
        }
      }

      if (ball.legal && legalBallsInOver >= 6) {
        overNo += 1;
        legalBallsInOver = 0;
        ballAttemptInOver = 0;
        // End of over strike swap
        const tmp = striker;
        striker = nonStriker;
        nonStriker = tmp;
        // Rotate bowler so same bowler doesn't bowl consecutive overs
        bowler = bowlers[(overNo - 1) % bowlers.length];
      }
    }

    return {
      battingTeam,
      bowlingTeam,
      striker,
      nonStriker,
      nextBatterIndex,
      bowler,
      overNo,
      legalBallsInOver,
      ballAttemptInOver,
      runs,
      wickets,
      legalBalls,
    };
  }

  public async step(): Promise<BallRow | null> {
    if (this.ticking) return null;
    this.ticking = true;

    try {
      const db = getDb();

      // Execute ball generation + persistence + over scoring inside a single DB transaction
      const outcomeResult = await db.transaction(async (client) => {
        const matchRes = await client.query<MatchRow>('SELECT * FROM matches WHERE id = $1', [this.matchId]);
        if (matchRes.rows.length === 0) return null;
        const match = matchRes.rows[0];

        if (match.status === 'completed') {
          if (this.autoRestartOnComplete) {
            this.pauseUntilResetTicks += 1;
            if (this.pauseUntilResetTicks >= 3) {
              return { resetNeeded: true as const };
            }
          }
          return null;
        }

        if (match.status === 'paused') {
          return null;
        }

        const allBallsRes = await client.query<BallRow>(
          'SELECT * FROM balls WHERE match_id = $1 ORDER BY seq ASC',
          [this.matchId],
        );
        const allBalls = allBallsRes.rows.map((b) => ({
          ...b,
          seq: Number(b.seq),
          innings: Number(b.innings) as 1 | 2,
          over_no: Number(b.over_no),
          ball_no: Number(b.ball_no),
          runs: Number(b.runs),
          extras: Number(b.extras),
        }));

        const lastSeq = allBalls.length > 0 ? allBalls[allBalls.length - 1].seq : 0;
        const innings = Number(match.current_innings) as 1 | 2;
        const innings1Balls = allBalls.filter((b) => b.innings === 1);
        const innings1Runs = innings1Balls.reduce((sum, b) => sum + b.runs + b.extras, 0);
        const target = innings === 2 ? innings1Runs + 1 : null;

        const currentBalls = allBalls.filter((b) => b.innings === innings);
        const state = this.deriveInningsState(match, innings, currentBalls);

        const isPowerplay = state.overNo <= 6;
        const isDeath = state.overNo >= Math.max(16, match.overs_limit - 4);
        const ev = generateOutcome(this.rng, isPowerplay, isDeath);

        const nextSeq = lastSeq + 1;
        const nextBallNo = ev.legal ? state.legalBallsInOver + 1 : Math.min(6, state.legalBallsInOver + 1);
        const newTotalRuns = state.runs + ev.runs + ev.extras;
        const newTotalWickets = state.wickets + (ev.wicket ? 1 : 0);
        const newLegalBalls = state.legalBalls + (ev.legal ? 1 : 0);

        const fallbackCommentary = buildFallbackCommentary(
          {
            over_no: state.overNo,
            ball_no: nextBallNo,
            batter: state.striker,
            bowler: state.bowler,
            runs: ev.runs,
            extras: ev.extras,
            extra_type: ev.extraType,
            wicket: ev.wicket,
            dismissal_type: ev.dismissalType,
          },
          { runs: newTotalRuns, wickets: newTotalWickets, battingTeam: state.battingTeam },
        );

        const insertedRes = await client.query<BallRow>(
          `INSERT INTO balls (
             match_id, seq, innings, over_no, ball_no,
             batter, non_striker, bowler,
             runs, extras, extra_type,
             wicket, dismissal_type, dismissed_batter,
             legal, commentary
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
           RETURNING *`,
          [
            this.matchId,
            nextSeq,
            innings,
            state.overNo,
            nextBallNo,
            state.striker,
            state.nonStriker,
            state.bowler,
            ev.runs,
            ev.extras,
            ev.extraType,
            ev.wicket,
            ev.dismissalType,
            ev.wicket ? state.striker : null,
            ev.legal,
            fallbackCommentary,
          ],
        );

        const rawBall = insertedRes.rows[0];
        const ball: BallRow = {
          ...rawBall,
          seq: Number(rawBall.seq),
          innings: Number(rawBall.innings) as 1 | 2,
          over_no: Number(rawBall.over_no),
          ball_no: Number(rawBall.ball_no),
          runs: Number(rawBall.runs),
          extras: Number(rawBall.extras),
          created_at: new Date(rawBall.created_at).toISOString(),
        };

        const overCompleted = ev.legal && nextBallNo === 6;
        let scoredCount = 0;
        if (overCompleted) {
          const scoreRes = await scoreOverPredictions(this.matchId, innings, state.overNo, client);
          scoredCount = scoreRes.scoredCount;
        }

        // Check innings / match completion
        const maxBalls = Number(match.overs_limit) * 6;
        const inningsEnded = newLegalBalls >= maxBalls || newTotalWickets >= 10;

        if (innings === 1 && inningsEnded) {
          await client.query(
            `UPDATE matches SET current_innings = 2, status = 'live', updated_at = NOW() WHERE id = $1`,
            [this.matchId],
          );
        } else if (innings === 2 && target !== null) {
          if (newTotalRuns >= target) {
            const wicketsLeft = 10 - newTotalWickets;
            const summary = `${state.battingTeam} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? '' : 's'}`;
            await client.query(
              `UPDATE matches SET status = 'completed', result_summary = $2, updated_at = NOW() WHERE id = $1`,
              [this.matchId, summary],
            );
          } else if (inningsEnded) {
            let summary = 'Match tied';
            if (newTotalRuns < target - 1) {
              const margin = target - 1 - newTotalRuns;
              summary = `${state.bowlingTeam} won by ${margin} run${margin === 1 ? '' : 's'}`;
            }
            await client.query(
              `UPDATE matches SET status = 'completed', result_summary = $2, updated_at = NOW() WHERE id = $1`,
              [this.matchId, summary],
            );
          } else {
            await client.query(`UPDATE matches SET updated_at = NOW() WHERE id = $1`, [this.matchId]);
          }
        } else {
          await client.query(`UPDATE matches SET updated_at = NOW() WHERE id = $1`, [this.matchId]);
        }

        return {
          resetNeeded: false as const,
          ball,
          overCompleted,
          scoredCount,
          context: {
            battingTeam: state.battingTeam,
            bowlingTeam: state.bowlingTeam,
            totalRuns: newTotalRuns,
            totalWickets: newTotalWickets,
            overs: `${Math.floor(newLegalBalls / 6)}.${newLegalBalls % 6}`,
          },
        };
      });

      if (!outcomeResult) return null;

      if (outcomeResult.resetNeeded) {
        await this.reset();
        return null;
      }

      const { ball, scoredCount, overCompleted, context } = outcomeResult;

      // Broadcast ball immediately so live delivery never waits on AI commentary
      const detail = await getMatchDetail(this.matchId);
      broadcastBall(this.matchId, ball, detail);

      if (overCompleted || scoredCount > 0) {
        const leaderboard = await getLeaderboard(this.matchId);
        broadcastLeaderboard(this.matchId, leaderboard);
      }

      // Non-blocking AI commentary upgrade (only runs if GROQ_API_KEY is configured)
      if (process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim().length >= 8 && process.env.NODE_ENV !== 'test') {
        void generateAiCommentary(ball, context)
          .then(async (aiRes) => {
            if (aiRes.source === 'groq') {
              await getDb().query('UPDATE balls SET commentary = $1 WHERE match_id = $2 AND seq = $3', [
                aiRes.commentary,
                this.matchId,
                ball.seq,
              ]);
              broadcastCommentaryUpdate(this.matchId, ball.seq, aiRes.commentary);
            }
          })
          .catch(() => {
            // already logged inside generateAiCommentary
          });
      }

      return ball;
    } finally {
      this.ticking = false;
    }
  }
}

let defaultSimulator: MatchSimulator | null = null;

export function getMatchSimulator(options?: {
  matchId?: string;
  intervalMs?: number;
  seed?: number;
  autoRestartOnComplete?: boolean;
}): MatchSimulator {
  if (!defaultSimulator) {
    defaultSimulator = new MatchSimulator(options);
  }
  return defaultSimulator;
}

export function resetDefaultSimulatorInstance(sim: MatchSimulator | null): void {
  defaultSimulator = sim;
}
