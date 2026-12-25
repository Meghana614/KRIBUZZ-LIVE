import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { getChatHistory, postChatMessage } from '../services/chatService.js';
import { broadcastChatMessage } from '../services/socketService.js';

const router = Router();

const postMessageSchema = z.object({
  matchId: z.string().min(1).max(64).default('demo'),
  message: z.string({ required_error: 'Message is required' }).max(1000),
});

router.get('/', async (req, res, next) => {
  try {
    const matchId = typeof req.query.matchId === 'string' && req.query.matchId.trim() ? req.query.matchId.trim() : 'demo';
    const limitRaw = typeof req.query.limit === 'string' ? Number(req.query.limit) : 100;
    const messages = await getChatHistory(matchId, Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : 100);
    res.status(200).json({ matchId, messages });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, validateBody(postMessageSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof postMessageSchema>;
    const { message, moderationSource } = await postChatMessage({
      matchId: body.matchId,
      userId: req.user!.id,
      username: req.user!.name,
      role: req.user!.role,
      rawMessage: body.message,
    });
    broadcastChatMessage(body.matchId, message);
    res.status(201).json({ message, moderation: { status: 'approved', source: moderationSource } });
  } catch (err) {
    next(err);
  }
});

export default router;
