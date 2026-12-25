import { Router } from 'express';
import { getBallsSince, getMatchDetail, listMatches } from '../services/matchService.js';
import { generateOverSummary } from '../services/aiService.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const matches = await listMatches();
    res.status(200).json({ matches });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const match = await getMatchDetail(req.params.id);
    res.status(200).json({ match });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/balls', async (req, res, next) => {
  try {
    const sinceRaw = req.query.since;
    const limitRaw = req.query.limit;
    const since = typeof sinceRaw === 'string' ? Number(sinceRaw) : 0;
    const limit = typeof limitRaw === 'string' ? Number(limitRaw) : 500;
    const balls = await getBallsSince(
      req.params.id,
      Number.isFinite(since) && since >= 0 ? since : 0,
      Number.isFinite(limit) && limit > 0 ? limit : 500,
    );
    res.status(200).json({
      matchId: req.params.id,
      since: Number.isFinite(since) && since >= 0 ? Math.floor(since) : 0,
      count: balls.length,
      balls,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/over-summary/:innings/:overNo', async (req, res, next) => {
  try {
    const match = await getMatchDetail(req.params.id);
    const innings = Number(req.params.innings) === 2 ? 2 : 1;
    const overNo = Number(req.params.overNo);
    const inn = match.innings[innings];
    const over = inn.overSummaries.find((o) => o.overNo === overNo);
    if (!over) {
      res.status(404).json({ error: `Over ${overNo} not found for innings ${innings}.`, code: 'OVER_NOT_FOUND' });
      return;
    }
    const result = await generateOverSummary(inn.battingTeam, inn.bowlingTeam, over);
    res.status(200).json({
      matchId: match.id,
      innings,
      overNo,
      summary: result.summary,
      source: result.source,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
