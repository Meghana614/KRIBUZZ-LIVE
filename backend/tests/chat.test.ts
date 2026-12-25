import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { setupTestContext, type TestContext } from './helpers.js';

describe('Fan Chat, Rate Limiting & AI Moderation', () => {
  let ctx: TestContext;
  let token: string;

  beforeEach(async () => {
    ctx = await setupTestContext();
    const res = await request(ctx.app).post('/api/auth/signup').send({
      name: 'Chat Fan',
      email: 'chatfan@example.com',
      password: 'Password123!',
    });
    token = res.body.token;
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await ctx.cleanup();
  });

  it('stores valid chat messages and returns history', async () => {
    const post = await request(ctx.app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ matchId: 'demo', message: 'What a cover drive from Kohli!' });

    expect(post.status).toBe(201);
    expect(post.body.message.username).toBe('Chat Fan');
    expect(post.body.message.message).toBe('What a cover drive from Kohli!');

    const history = await request(ctx.app).get('/api/chat?matchId=demo');
    expect(history.status).toBe(200);
    expect(history.body.messages.length).toBe(1);
    expect(history.body.messages[0].message).toContain('cover drive');
  });

  it('validates empty and overly long messages and sanitizes HTML', async () => {
    const empty = await request(ctx.app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: '    ' });
    expect(empty.status).toBe(400);

    const tooLong = await request(ctx.app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'a'.repeat(301) });
    expect(tooLong.status).toBe(400);

    const xss = await request(ctx.app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: '<b>Go India!</b>' });
    expect(xss.status).toBe(201);
    expect(xss.body.message.message).toBe('Go India!');
  });

  it('enforces max 5 messages per 10 seconds and rejects 6th with HTTP 429', async () => {
    for (let i = 1; i <= 5; i++) {
      const res = await request(ctx.app)
        .post('/api/chat')
        .set('Authorization', `Bearer ${token}`)
        .send({ message: `Cheer message ${i}` });
      expect(res.status).toBe(201);
    }

    const sixth = await request(ctx.app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'Cheer message 6' });
    expect(sixth.status).toBe(429);
    expect(sixth.body.code).toBe('CHAT_RATE_LIMITED');
  });

  it('blocks abusive messages with HTTP 422 via fallback moderation when Groq is offline', async () => {
    const res = await request(ctx.app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'you are such an asshole loser' });
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('MESSAGE_MODERATED');
  });

  it('uses Groq moderation when configured and falls back cleanly when Groq fails', async () => {
    process.env.GROQ_API_KEY = 'test-mock-groq-key-12345';

    // 1. Groq returns blocked decision
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  allowed: false,
                  reason: 'Please avoid toxic banter toward other fans.',
                }),
              },
            },
          ],
        }),
      }),
    );

    const blocked = await request(ctx.app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'Stop watching cricket completely, trash fan!' });
    expect(blocked.status).toBe(422);
    expect(blocked.body.details.source).toBe('groq');

    // 2. Groq fails -> fallback still safely handles clean message
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Groq timeout')));
    const fallbackOk = await request(ctx.app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'Great bowling spell by Bumrah!' });
    expect(fallbackOk.status).toBe(201);
    expect(fallbackOk.body.moderation.source).toBe('fallback');
  });
});
