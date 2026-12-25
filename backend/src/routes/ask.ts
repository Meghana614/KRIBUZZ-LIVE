import { Router } from 'express';
import { z } from 'zod';
import { askLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { askTheMatch } from '../services/aiService.js';
import { getMatchDetail } from '../services/matchService.js';
import { sanitizeText } from '../utils/sanitize.js';

const router = Router();

const askSchema = z.object({
  matchId: z.string().min(1).max(64).default('demo'),
  question: z.string().min(2, 'Please ask a question').max(400),
});

router.post('/', askLimiter, validateBody(askSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof askSchema>;
    const cleanedQuestion = sanitizeText(body.question);
    if (cleanedQuestion.length < 2) {
      res.status(400).json({ error: 'Please ask a valid question.', code: 'VALIDATION_ERROR' });
      return;
    }

    const match = await getMatchDetail(body.matchId);
    const result = await askTheMatch(cleanedQuestion, match);

    res.status(200).json({
      matchId: body.matchId,
      question: cleanedQuestion,
      answer: result.answer,
      supported: result.supported,
      source: result.source,
      context: result.factsUsed,
      answeredAt: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
