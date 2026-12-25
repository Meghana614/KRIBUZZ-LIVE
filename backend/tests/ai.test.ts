import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { setupTestContext, type TestContext } from './helpers.js';
import { generateAiCommentary } from '../src/services/aiService.js';
import type { BallRow } from '../src/db/types.js';

describe('Ask the Match AI & Commentary Fallback', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await setupTestContext({ oversLimit: 5, seed: 9 });
    await ctx.db.query(
      `INSERT INTO balls (match_id, seq, innings, over_no, ball_no, batter, non_striker, bowler, runs, extras, wicket, dismissal_type, dismissed_batter, legal, commentary)
       VALUES
       ('demo', 1, 1, 1, 1, 'Rohit Sharma', 'Yashasvi Jaiswal', 'Mitchell Starc', 4, 0, FALSE, NULL, NULL, TRUE, 'Four!'),
       ('demo', 2, 1, 1, 2, 'Rohit Sharma', 'Yashasvi Jaiswal', 'Mitchell Starc', 6, 0, FALSE, NULL, NULL, TRUE, 'Six!'),
       ('demo', 3, 1, 1, 3, 'Rohit Sharma', 'Yashasvi Jaiswal', 'Mitchell Starc', 0, 0, TRUE, 'bowled', 'Rohit Sharma', TRUE, 'Wicket!')`,
    );
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    delete process.env.GROQ_API_KEY;
    await ctx.cleanup();
  });

  it('answers score, highest scorer, wickets, run rate, and bowler questions using verified DB stats', async () => {
    const score = await request(ctx.app).post('/api/ask').send({ question: 'What is the current score?' });
    expect(score.status).toBe(200);
    expect(score.body.supported).toBe(true);
    expect(score.body.answer).toContain('10/1');
    expect(score.body.answer).toContain('0.3');

    const topBatter = await request(ctx.app).post('/api/ask').send({ question: 'Who is the highest scorer?' });
    expect(topBatter.status).toBe(200);
    expect(topBatter.body.answer).toContain('Rohit Sharma');
    expect(topBatter.body.answer).toContain('10');

    const wickets = await request(ctx.app).post('/api/ask').send({ question: 'How many wickets have fallen?' });
    expect(wickets.status).toBe(200);
    expect(wickets.body.answer).toContain('1 wicket');

    const bowler = await request(ctx.app).post('/api/ask').send({ question: 'Which bowler has taken the most wickets?' });
    expect(bowler.status).toBe(200);
    expect(bowler.body.answer).toContain('Mitchell Starc');
    expect(bowler.body.answer).toContain('1 wicket');
  });

  it('refuses unsupported questions outside match data', async () => {
    const weather = await request(ctx.app).post('/api/ask').send({ question: 'What is the weather tomorrow?' });
    expect(weather.status).toBe(200);
    expect(weather.body.supported).toBe(false);
  });

  it('falls back safely for commentary and Ask the Match when Groq fails', async () => {
    process.env.GROQ_API_KEY = 'test-mock-key-12345';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network down')));

    const sampleBall: BallRow = {
      id: 1,
      match_id: 'demo',
      seq: 1,
      innings: 1,
      over_no: 1,
      ball_no: 1,
      batter: 'Rohit Sharma',
      non_striker: 'Yashasvi Jaiswal',
      bowler: 'Mitchell Starc',
      runs: 4,
      extras: 0,
      extra_type: null,
      wicket: false,
      dismissal_type: null,
      dismissed_batter: null,
      legal: true,
      commentary: '',
      created_at: new Date().toISOString(),
    };

    const comm = await generateAiCommentary(sampleBall, {
      battingTeam: 'India',
      bowlingTeam: 'Australia',
      totalRuns: 4,
      totalWickets: 0,
      overs: '0.1',
    });
    expect(comm.source).toBe('fallback');
    expect(comm.commentary).toContain('FOUR');
    expect(comm.commentary).toContain('Rohit Sharma');
    expect(comm.commentary).toContain('Mitchell Starc');

    const askRes = await request(ctx.app).post('/api/ask').send({ question: 'What is the current run rate?' });
    expect(askRes.status).toBe(200);
    expect(askRes.body.source).toBe('fallback');
    expect(askRes.body.answer).toContain('20');
  });
});
