import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/pool.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { listUsersForAdmin } from '../services/authService.js';
import { getMatchDetail } from '../services/matchService.js';
import { getMatchSimulator } from '../services/simulatorService.js';
import { getConnectedClientCount } from '../services/socketService.js';

const router = Router();

// All admin routes require authentication AND admin role verified server-side.
router.use(requireAuth, requireRole('admin'));

const simulateSchema = z.object({
  action: z.enum(['start', 'stop', 'reset', 'step']),
  intervalMs: z.coerce.number().int().min(100).max(60000).optional(),
  oversLimit: z.coerce.number().int().min(1).max(50).optional(),
  seed: z.coerce.number().int().optional(),
});

router.post('/simulate', validateBody(simulateSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof simulateSchema>;
    const sim = getMatchSimulator();

    let lastBall = null;
    if (body.action === 'start') {
      await sim.start(body.intervalMs);
    } else if (body.action === 'stop') {
      await sim.stop();
    } else if (body.action === 'reset') {
      await sim.reset({ seed: body.seed, oversLimit: body.oversLimit });
    } else if (body.action === 'step') {
      lastBall = await sim.step();
    }

    const status = await sim.getStatus();
    res.status(200).json({
      action: body.action,
      simulator: status,
      ...(lastBall ? { ball: lastBall } : {}),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/status', async (_req, res, next) => {
  try {
    const db = getDb();
    const sim = getMatchSimulator();
    const simStatus = await sim.getStatus();
    const match = await getMatchDetail(sim.getMatchId());

    const countsRes = await db.query<{
      users_count: string;
      balls_count: string;
      predictions_count: string;
      chat_count: string;
    }>(
      `SELECT
         (SELECT COUNT(*)::int FROM users) AS users_count,
         (SELECT COUNT(*)::int FROM balls WHERE match_id = $1) AS balls_count,
         (SELECT COUNT(*)::int FROM predictions WHERE match_id = $1) AS predictions_count,
         (SELECT COUNT(*)::int FROM chat WHERE match_id = $1) AS chat_count`,
      [sim.getMatchId()],
    );

    const c = countsRes.rows[0];
    res.status(200).json({
      simulator: simStatus,
      realtime: {
        connectedClients: getConnectedClientCount(),
      },
      ai: {
        provider: 'groq',
        model: process.env.GROQ_MODEL || 'llama-3.1-8b-instant',
        configured: Boolean(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim().length >= 8),
      },
      stats: {
        totalUsers: Number(c?.users_count ?? 0),
        totalBalls: Number(c?.balls_count ?? 0),
        totalPredictions: Number(c?.predictions_count ?? 0),
        totalChatMessages: Number(c?.chat_count ?? 0),
      },
      matchSummary: {
        id: match.id,
        teams: `${match.team_a} vs ${match.team_b}`,
        status: match.status,
        innings: match.current_innings,
        score: `${match.active.battingTeam} ${match.active.runs}/${match.active.wickets} (${match.active.overs})`,
        runRate: match.active.runRate,
        lastSeq: match.last_seq,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/users', async (_req, res, next) => {
  try {
    const users = await listUsersForAdmin();
    res.status(200).json({ users });
  } catch (err) {
    next(err);
  }
});

export default router;
