import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { setupTestContext, type TestContext } from './helpers.js';

describe('Health, Authentication & Authorization', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await setupTestContext();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('returns healthy status from GET /api/health', async () => {
    const res = await request(ctx.app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database.connected).toBe(true);
    expect(res.body.service).toBe('krikbuzz-live-backend');
  });

  it('signs up a new fan user, hashes password, and rejects duplicate emails', async () => {
    const signup = await request(ctx.app).post('/api/auth/signup').send({
      name: 'Rohit Fan',
      email: 'rohit.fan@example.com',
      password: 'Password123!',
    });

    expect(signup.status).toBe(201);
    expect(signup.body.user.email).toBe('rohit.fan@example.com');
    expect(signup.body.user.role).toBe('fan');
    expect(signup.body.user.password_hash).toBeUndefined();
    expect(typeof signup.body.token).toBe('string');

    // Verify password is stored hashed in PostgreSQL
    const dbUser = await ctx.db.query<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE email = $1',
      ['rohit.fan@example.com'],
    );
    expect(dbUser.rows[0].password_hash).not.toBe('Password123!');
    expect(dbUser.rows[0].password_hash.startsWith('$2')).toBe(true);

    // Duplicate email rejected with 409
    const dup = await request(ctx.app).post('/api/auth/signup').send({
      name: 'Duplicate Fan',
      email: 'rohit.fan@example.com',
      password: 'AnotherPassword123!',
    });
    expect(dup.status).toBe(409);
  });

  it('logs in valid users and rejects invalid credentials', async () => {
    await request(ctx.app).post('/api/auth/signup').send({
      name: 'Virat Fan',
      email: 'virat@example.com',
      password: 'Password123!',
    });

    const bad = await request(ctx.app).post('/api/auth/login').send({
      email: 'virat@example.com',
      password: 'WrongPassword',
    });
    expect(bad.status).toBe(401);

    const good = await request(ctx.app).post('/api/auth/login').send({
      email: 'virat@example.com',
      password: 'Password123!',
    });
    expect(good.status).toBe(200);
    expect(good.body.token).toBeTruthy();

    const me = await request(ctx.app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${good.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('virat@example.com');
  });

  it('rejects unauthenticated requests to protected endpoints', async () => {
    const res1 = await request(ctx.app).get('/api/auth/me');
    expect(res1.status).toBe(401);

    const res2 = await request(ctx.app).get('/api/admin/status');
    expect(res2.status).toBe(401);

    const res3 = await request(ctx.app).post('/api/predictions').send({ overNo: 1, bucket: '6-10' });
    expect(res3.status).toBe(401);
  });

  it('enforces server-side admin role authorization', async () => {
    // Sign up as normal fan
    const fanRes = await request(ctx.app).post('/api/auth/signup').send({
      name: 'Regular Fan',
      email: 'fan@example.com',
      password: 'Password123!',
      role: 'admin', // attempted privilege escalation must be ignored
    });
    expect(fanRes.status).toBe(201);
    expect(fanRes.body.user.role).toBe('fan');

    // Fan cannot access admin routes
    const fanAdmin = await request(ctx.app)
      .get('/api/admin/status')
      .set('Authorization', `Bearer ${fanRes.body.token}`);
    expect(fanAdmin.status).toBe(403);

    const fanSim = await request(ctx.app)
      .post('/api/admin/simulate')
      .set('Authorization', `Bearer ${fanRes.body.token}`)
      .send({ action: 'step' });
    expect(fanSim.status).toBe(403);

    // Seeded admin succeeds
    const admin = await ctx.createAdmin();
    const adminLogin = await request(ctx.app).post('/api/auth/login').send({
      email: admin.email,
      password: admin.password,
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe('admin');

    const adminStatus = await request(ctx.app)
      .get('/api/admin/status')
      .set('Authorization', `Bearer ${adminLogin.body.token}`);
    expect(adminStatus.status).toBe(200);
    expect(adminStatus.body.matchSummary.id).toBe('demo');

    const adminStep = await request(ctx.app)
      .post('/api/admin/simulate')
      .set('Authorization', `Bearer ${adminLogin.body.token}`)
      .send({ action: 'step' });
    expect(adminStep.status).toBe(200);
    expect(adminStep.body.ball.seq).toBe(1);
  });
});
