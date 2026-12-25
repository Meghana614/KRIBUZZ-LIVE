import { Router } from 'express';
import { checkDbHealth } from '../db/pool.js';
import { getConnectedClientCount } from '../services/socketService.js';
import { getMatchSimulator } from '../services/simulatorService.js';

const router = Router();

router.get('/', async (_req, res) => {
  const dbHealth = await checkDbHealth();
  const sim = getMatchSimulator();
  const statusCode = dbHealth.ok ? 200 : 503;

  res.status(statusCode).json({
    status: dbHealth.ok ? 'ok' : 'degraded',
    service: 'krikbuzz-live-backend',
    timestamp: new Date().toISOString(),
    uptimeSec: Math.floor(process.uptime()),
    database: {
      connected: dbHealth.ok,
      latencyMs: dbHealth.latencyMs,
      ...(dbHealth.error ? { error: dbHealth.error } : {}),
    },
    realtime: {
      connectedClients: getConnectedClientCount(),
    },
    simulator: {
      running: sim.isRunning(),
      matchId: sim.getMatchId(),
      intervalMs: sim.getIntervalMs(),
    },
    ai: {
      provider: 'groq',
      configured: Boolean(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim().length >= 8),
    },
  });
});

export default router;
