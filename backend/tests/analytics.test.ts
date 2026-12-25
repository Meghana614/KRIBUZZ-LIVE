import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { setupTestContext, type TestContext } from './helpers.js';
import { computeStreaksAndBadges } from '../src/services/predictionService.js';

describe('Advanced Analytics, Win Probability, Over Summaries & Badges', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await setupTestContext({ oversLimit: 20, seed: 55 });
    await ctx.db.query(
      `INSERT INTO balls (match_id, seq, innings, over_no, ball_no, batter, non_striker, bowler, runs, extras, wicket, dismissal_type, dismissed_batter, legal, commentary)
       VALUES
       ('demo', 1, 1, 1, 1, 'Rohit Sharma', 'Yashasvi Jaiswal', 'Mitchell Starc', 4, 0, FALSE, NULL, NULL, TRUE, 'Four!'),
       ('demo', 2, 1, 1, 2, 'Rohit Sharma', 'Yashasvi Jaiswal', 'Mitchell Starc', 6, 0, FALSE, NULL, NULL, TRUE, 'Six!'),
       ('demo', 3, 1, 1, 3, 'Rohit Sharma', 'Yashasvi Jaiswal', 'Mitchell Starc', 0, 0, TRUE, 'bowled', 'Rohit Sharma', TRUE, 'Wicket!'),
       ('demo', 4, 1, 1, 4, 'Virat Kohli', 'Yashasvi Jaiswal', 'Mitchell Starc', 1, 0, FALSE, NULL, NULL, TRUE, 'Single'),
       ('demo', 5, 1, 1, 5, 'Yashasvi Jaiswal', 'Virat Kohli', 'Mitchell Starc', 4, 0, FALSE, NULL, NULL, TRUE, 'Four!'),
       ('demo', 6, 1, 1, 6, 'Yashasvi Jaiswal', 'Virat Kohli', 'Mitchell Starc', 2, 0, FALSE, NULL, NULL, TRUE, 'Two')`,
    );
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('computes live win probability, turning points, FOW, partnerships, and phases', async () => {
    const res = await request(ctx.app).get('/api/matches/demo');
    expect(res.status).toBe(200);
    const match = res.body.match;

    // Win probability sums to 100 and includes timeline & turning point for the wicket
    expect(match.winProbability.teamAPct + match.winProbability.teamBPct).toBe(100);
    expect(match.winProbability.timeline.length).toBe(6);
    expect(match.winProbability.turningPoints.some((t: { turningPoint: string | null }) => t.turningPoint?.includes('Wicket'))).toBe(true);

    // Fall of wickets
    const inn1 = match.innings[1];
    expect(inn1.fallOfWickets.length).toBe(1);
    expect(inn1.fallOfWickets[0]).toMatchObject({
      wicketNo: 1,
      score: 10,
      overs: '0.3',
      batter: 'Rohit Sharma',
    });

    // Partnerships: 1st broken (10 runs) + 2nd active (7 runs)
    expect(inn1.partnerships.length).toBe(2);
    expect(inn1.partnerships[0]).toMatchObject({ runs: 10, active: false });
    expect(inn1.partnerships[1]).toMatchObject({ runs: 7, active: true });

    // Phases: Powerplay (1-6), Middle (7-15), Death (16-20)
    expect(inn1.phases.map((p: { name: string }) => p.name)).toEqual(['Powerplay', 'Middle', 'Death']);
    expect(inn1.phases[0]).toMatchObject({ runs: 17, wickets: 1, overs: '1.0' });
  });

  it('returns grounded over summary from GET /api/matches/:id/over-summary/:innings/:overNo', async () => {
    const res = await request(ctx.app).get('/api/matches/demo/over-summary/1/1');
    expect(res.status).toBe(200);
    expect(res.body.overNo).toBe(1);
    expect(res.body.summary).toContain('17 runs');
    expect(res.body.summary).toContain('1 wicket');
  });

  it('computes prediction streaks and achievement badges accurately', () => {
    const result = computeStreaksAndBadges([
      { innings: 1, over_no: 1, scored: true, points: 10 },
      { innings: 1, over_no: 2, scored: true, points: 10 },
      { innings: 1, over_no: 3, scored: true, points: 10 },
      { innings: 1, over_no: 4, scored: true, points: 3 },
      { innings: 1, over_no: 5, scored: false, points: 0 },
    ]);

    expect(result.currentStreak).toBe(4);
    expect(result.bestStreak).toBe(4);
    const ids = result.badges.map((b) => b.id);
    expect(ids).toContain('oracle');
    expect(ids).toContain('hot_streak');
    expect(ids).toContain('sharp_eye');
    expect(ids).toContain('regular');
  });
});
