import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { getLeaderboard, getUserPredictions, submitPrediction } from '../services/predictionService.js';

export const predictionsRouter = Router();
export const leaderboardRouter = Router();

const createPredictionSchema = z.object({
  matchId: z.string().min(1).max(64).default('demo'),
  innings: z.union([z.literal(1), z.literal(2)]).optional(),
  overNo: z.coerce.number().int().min(1).max(50).optional(),
  over_no: z.coerce.number().int().min(1).max(50).optional(),
  bucket: z.enum(['0-5', '6-10', '11+']),
}).refine((data) => data.overNo !== undefined || data.over_no !== undefined, {
  message: 'overNo is required',
  path: ['overNo'],
});

predictionsRouter.post('/', requireAuth, validateBody(createPredictionSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof createPredictionSchema>;
    const overNo = (body.overNo ?? body.over_no)!;
    const prediction = await submitPrediction({
      matchId: body.matchId,
      userId: req.user!.id,
      innings: body.innings,
      overNo,
      bucket: body.bucket,
    });
    res.status(201).json({ prediction });
  } catch (err) {
    next(err);
  }
});

predictionsRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const matchId = typeof req.query.matchId === 'string' && req.query.matchId.trim() ? req.query.matchId.trim() : 'demo';
    const predictions = await getUserPredictions(req.user!.id, matchId);
    const totalPoints = predictions.reduce((sum, p) => sum + p.points, 0);
    res.status(200).json({ predictions, totalPoints });
  } catch (err) {
    next(err);
  }
});

leaderboardRouter.get('/', async (req, res, next) => {
  try {
    const matchId = typeof req.query.matchId === 'string' && req.query.matchId.trim() ? req.query.matchId.trim() : 'demo';
    const limitRaw = typeof req.query.limit === 'string' ? Number(req.query.limit) : 50;
    const leaderboard = await getLeaderboard(matchId, Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : 50);
    res.status(200).json({ matchId, leaderboard });
  } catch (err) {
    next(err);
  }
});
