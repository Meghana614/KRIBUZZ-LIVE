import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { setupTestContext, type TestContext } from './helpers.js';
import { scoreOverPredictions, scorePrediction } from '../src/services/predictionService.js';

describe('Prediction System, Scoring & Leaderboard', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await setupTestContext({ oversLimit: 5, seed: 7 });
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('scores exact (10), adjacent (3), and incorrect (0) predictions correctly', () => {
    // Exact matches -> 10
    expect(scorePrediction('0-5', 0)).toBe(10);
    expect(scorePrediction('0-5', 5)).toBe(10);
    expect(scorePrediction('6-10', 6)).toBe(10);
    expect(scorePrediction('6-10', 10)).toBe(10);
    expect(scorePrediction('11+', 11)).toBe(10);
    expect(scorePrediction('11+', 24)).toBe(10);

    // Adjacent matches -> 3
    expect(scorePrediction('0-5', 7)).toBe(3);
    expect(scorePrediction('6-10', 4)).toBe(3);
    expect(scorePrediction('6-10', 14)).toBe(3);
    expect(scorePrediction('11+', 8)).toBe(3);

    // Incorrect (non-adjacent) matches -> 0
    expect(scorePrediction('0-5', 12)).toBe(0);
    expect(scorePrediction('11+', 2)).toBe(0);
  });

  it('allows prediction submission, rejects duplicate and locked predictions, and updates leaderboard', async () => {
    const fanA = await request(ctx.app).post('/api/auth/signup').send({
      name: 'Fan Exact',
      email: 'exact@example.com',
      password: 'Password123!',
    });
    const fanB = await request(ctx.app).post('/api/auth/signup').send({
      name: 'Fan Adjacent',
      email: 'adj@example.com',
      password: 'Password123!',
    });
    const fanC = await request(ctx.app).post('/api/auth/signup').send({
      name: 'Fan Miss',
      email: 'miss@example.com',
      password: 'Password123!',
    });

    // Submit predictions for Over 1 before over starts
    const p1 = await request(ctx.app)
      .post('/api/predictions')
      .set('Authorization', `Bearer ${fanA.body.token}`)
      .send({ matchId: 'demo', overNo: 1, bucket: '6-10' });
    expect(p1.status).toBe(201);

    // Duplicate prediction rejected with 409
    const dup = await request(ctx.app)
      .post('/api/predictions')
      .set('Authorization', `Bearer ${fanA.body.token}`)
      .send({ matchId: 'demo', overNo: 1, bucket: '11+' });
    expect(dup.status).toBe(409);

    await request(ctx.app)
      .post('/api/predictions')
      .set('Authorization', `Bearer ${fanB.body.token}`)
      .send({ matchId: 'demo', overNo: 1, bucket: '0-5' });

    await request(ctx.app)
      .post('/api/predictions')
      .set('Authorization', `Bearer ${fanC.body.token}`)
      .send({ matchId: 'demo', overNo: 1, bucket: '11+' });

    // Record an over totaling exactly 8 runs (bucket '6-10') -> A=10, B=3, C=3
    // Better: record 3 runs (bucket '0-5') -> B=10 (exact), A=3 (adjacent), C=0 (miss)!
    await ctx.db.query(
      `INSERT INTO balls (match_id, seq, innings, over_no, ball_no, batter, bowler, runs, extras, wicket, legal, commentary)
       VALUES
       ('demo', 1, 1, 1, 1, 'Rohit Sharma', 'Mitchell Starc', 1, 0, FALSE, TRUE, '1 run'),
       ('demo', 2, 1, 1, 2, 'Yashasvi Jaiswal', 'Mitchell Starc', 0, 0, FALSE, TRUE, 'dot'),
       ('demo', 3, 1, 1, 3, 'Yashasvi Jaiswal', 'Mitchell Starc', 2, 0, FALSE, TRUE, '2 runs'),
       ('demo', 4, 1, 1, 4, 'Yashasvi Jaiswal', 'Mitchell Starc', 0, 0, FALSE, TRUE, 'dot'),
       ('demo', 5, 1, 1, 5, 'Yashasvi Jaiswal', 'Mitchell Starc', 0, 0, FALSE, TRUE, 'dot'),
       ('demo', 6, 1, 1, 6, 'Yashasvi Jaiswal', 'Mitchell Starc', 0, 0, FALSE, TRUE, 'dot')`,
    );

    // Submitting for Over 1 now MUST be locked (409)
    const lateFan = await request(ctx.app).post('/api/auth/signup').send({
      name: 'Late Fan',
      email: 'late@example.com',
      password: 'Password123!',
    });
    const lockedRes = await request(ctx.app)
      .post('/api/predictions')
      .set('Authorization', `Bearer ${lateFan.body.token}`)
      .send({ matchId: 'demo', overNo: 1, bucket: '0-5' });
    expect(lockedRes.status).toBe(409);
    expect(lockedRes.body.code).toBe('PREDICTION_LOCKED');

    // Score Over 1 predictions
    const scoreRes = await scoreOverPredictions('demo', 1, 1);
    expect(scoreRes.scoredCount).toBe(3);
    expect(scoreRes.actualRuns).toBe(3);
    expect(scoreRes.actualBucket).toBe('0-5');

    const lbRes = await request(ctx.app).get('/api/leaderboard?matchId=demo');
    expect(lbRes.status).toBe(200);
    const lb = lbRes.body.leaderboard as Array<{ name: string; total_points: number; rank: number }>;
    expect(lb.length).toBe(3);
    expect(lb[0]).toMatchObject({ rank: 1, name: 'Fan Adjacent', total_points: 10 });
    expect(lb[1]).toMatchObject({ rank: 2, name: 'Fan Exact', total_points: 3 });
    expect(lb[2]).toMatchObject({ rank: 3, name: 'Fan Miss', total_points: 0 });
  });
});
