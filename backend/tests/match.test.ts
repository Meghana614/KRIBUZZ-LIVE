import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { setupTestContext, type TestContext } from './helpers.js';

describe('Matches, Ball Storage, Score Calculation & Two-Innings Handling', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await setupTestContext({ oversLimit: 2, seed: 101 });
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('exposes match information for India vs Australia demo match', async () => {
    const listRes = await request(ctx.app).get('/api/matches');
    expect(listRes.status).toBe(200);
    expect(listRes.body.matches.length).toBeGreaterThanOrEqual(1);

    const detailRes = await request(ctx.app).get('/api/matches/demo');
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.match.team_a).toBe('India');
    expect(detailRes.body.match.team_b).toBe('Australia');
    expect(detailRes.body.match.current_innings).toBe(1);

    const missing = await request(ctx.app).get('/api/matches/does-not-exist');
    expect(missing.status).toBe(404);
  });

  it('stores deliveries with monotonically increasing unique sequence numbers and calculates score accurately', async () => {
    // Generate 8 deliveries
    for (let i = 0; i < 8; i++) {
      const ball = await ctx.simulator.step();
      expect(ball).not.toBeNull();
    }

    const ballsRes = await request(ctx.app).get('/api/matches/demo/balls?since=0');
    expect(ballsRes.status).toBe(200);
    const balls = ballsRes.body.balls as Array<{
      seq: number;
      runs: number;
      extras: number;
      wicket: boolean;
      legal: boolean;
      commentary: string;
    }>;
    expect(balls.length).toBe(8);

    // Monotonically increasing unique seq 1..8
    expect(balls.map((b) => b.seq)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    // Every ball has fallback commentary stored
    for (const b of balls) {
      expect(b.commentary.length).toBeGreaterThan(10);
    }

    // Verify match detail calculations match stored balls exactly
    const expectedRuns = balls.reduce((sum, b) => sum + b.runs + b.extras, 0);
    const expectedWickets = balls.filter((b) => b.wicket).length;
    const expectedLegalBalls = balls.filter((b) => b.legal).length;
    const expectedOvers = `${Math.floor(expectedLegalBalls / 6)}.${expectedLegalBalls % 6}`;
    const expectedRunRate =
      expectedLegalBalls > 0 ? Number(((expectedRuns * 6) / expectedLegalBalls).toFixed(2)) : 0;

    const matchRes = await request(ctx.app).get('/api/matches/demo');
    const active = matchRes.body.match.active;
    expect(active.runs).toBe(expectedRuns);
    expect(active.wickets).toBe(expectedWickets);
    expect(active.overs).toBe(expectedOvers);
    expect(active.runRate).toBe(expectedRunRate);

    // Incremental fetch since seq 5 returns 6,7,8
    const incRes = await request(ctx.app).get('/api/matches/demo/balls?since=5');
    expect(incRes.body.balls.map((b: { seq: number }) => b.seq)).toEqual([6, 7, 8]);
  });

  it('prevents duplicate seq rows at database level', async () => {
    await ctx.simulator.step();
    await expect(
      ctx.db.query(
        `INSERT INTO balls (match_id, seq, innings, over_no, ball_no, batter, bowler, runs, extras, wicket, legal, commentary)
         VALUES ('demo', 1, 1, 1, 1, 'Test', 'Bowler', 0, 0, FALSE, TRUE, 'Duplicate')`,
      ),
    ).rejects.toThrow();
  });

  it('handles full two-innings progression and computes match result', async () => {
    // 2 overs per innings -> max 24 legal balls (+ wides/no-balls), so loop safely up to 80 steps
    let completed = false;
    let sawInnings2 = false;

    for (let i = 0; i < 80; i++) {
      await ctx.simulator.step();
      const res = await request(ctx.app).get('/api/matches/demo');
      const m = res.body.match;
      if (m.current_innings === 2) {
        sawInnings2 = true;
        expect(m.active.target).toBe(m.innings[1].runs + 1);
      }
      if (m.status === 'completed') {
        completed = true;
        expect(m.result_summary).toBeTruthy();
        break;
      }
    }

    expect(sawInnings2).toBe(true);
    expect(completed).toBe(true);
  });
});
