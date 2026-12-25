import { getDb } from '../db/pool.js';
import type {
  BallRow,
  BatterStats,
  BowlerStats,
  FallOfWicket,
  InningsSummary,
  MatchDetail,
  MatchRow,
  OverSummary,
  Partnership,
  PhaseStats,
  WinProbabilityPoint,
} from '../db/types.js';
import { ApiError } from '../middleware/error.js';

export function formatOvers(legalBalls: number): string {
  const completed = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${completed}.${rem}`;
}

export function ballShortLabel(ball: BallRow): string {
  if (ball.wicket) return 'W';
  if (ball.extra_type === 'wide') return ball.extras > 1 ? `${ball.extras}WD` : 'WD';
  if (ball.extra_type === 'no_ball') {
    return ball.runs > 0 ? `${ball.runs}+NB` : 'NB';
  }
  if (ball.extra_type === 'bye') return `${ball.extras}B`;
  if (ball.extra_type === 'leg_bye') return `${ball.extras}LB`;
  return String(ball.runs);
}

export function getInningsTeams(match: MatchRow, innings: 1 | 2): { battingTeam: string; bowlingTeam: string } {
  const teamA = match.team_a;
  const teamB = match.team_b;

  let firstBatting = teamA;
  if (match.toss_winner && match.toss_decision) {
    if (match.toss_winner === teamA) {
      firstBatting = match.toss_decision === 'bat' ? teamA : teamB;
    } else if (match.toss_winner === teamB) {
      firstBatting = match.toss_decision === 'bat' ? teamB : teamA;
    }
  }
  const secondBatting = firstBatting === teamA ? teamB : teamA;

  return innings === 1
    ? { battingTeam: firstBatting, bowlingTeam: secondBatting }
    : { battingTeam: secondBatting, bowlingTeam: firstBatting };
}

function buildDeterministicOverSummary(over: OverSummary, battingTeam: string): string {
  const phase = over.overNo <= 6 ? 'powerplay' : over.overNo <= 15 ? 'middle-overs' : 'death-overs';
  const parts: string[] = [];

  if (!over.completed) {
    parts.push(`Over ${over.overNo} in progress: ${battingTeam} have taken ${over.runs} run${over.runs === 1 ? '' : 's'}`);
  } else if (over.runs >= 15) {
    parts.push(`Explosive ${phase} over! ${battingTeam} hammered ${over.runs} runs off ${over.bowler}`);
  } else if (over.runs <= 4) {
    parts.push(`Tight ${phase} over from ${over.bowler}, conceding just ${over.runs} run${over.runs === 1 ? '' : 's'}`);
  } else {
    parts.push(`${battingTeam} collected ${over.runs} run${over.runs === 1 ? '' : 's'} from Over ${over.overNo} bowled by ${over.bowler}`);
  }

  const highlights: string[] = [];
  if (over.wickets > 0) {
    highlights.push(`${over.wickets} wicket${over.wickets === 1 ? '' : 's'}`);
  }
  if (over.sixes > 0) {
    highlights.push(`${over.sixes} six${over.sixes === 1 ? '' : 'es'}`);
  }
  if (over.fours > 0) {
    highlights.push(`${over.fours} four${over.fours === 1 ? '' : 's'}`);
  }

  return highlights.length > 0 ? `${parts[0]} (${highlights.join(', ')}).` : `${parts[0]}.`;
}

function computePhaseBounds(oversLimit: number): Array<{ name: PhaseStats['name']; start: number; end: number }> {
  if (oversLimit >= 16) {
    return [
      { name: 'Powerplay', start: 1, end: 6 },
      { name: 'Middle', start: 7, end: 15 },
      { name: 'Death', start: 16, end: oversLimit },
    ];
  }
  const pEnd = Math.max(1, Math.ceil(oversLimit * 0.3));
  const mEnd = Math.max(pEnd, Math.ceil(oversLimit * 0.75));
  const phases: Array<{ name: PhaseStats['name']; start: number; end: number }> = [
    { name: 'Powerplay', start: 1, end: pEnd },
  ];
  if (mEnd > pEnd) phases.push({ name: 'Middle', start: pEnd + 1, end: mEnd });
  if (oversLimit > mEnd) phases.push({ name: 'Death', start: mEnd + 1, end: oversLimit });
  return phases;
}

export function computeWinProbabilityTimeline(
  match: MatchRow,
  allBalls: BallRow[],
  innings1Runs: number,
): MatchDetail['winProbability'] {
  const teamA = match.team_a;
  const teamB = match.team_b;
  const maxBalls = Math.max(6, Number(match.overs_limit) * 6);
  const parTotal = Math.round(Number(match.overs_limit) * 8.5); // ~170 par in 20 overs

  const clamp = (v: number, min = 2, max = 98) => Math.max(min, Math.min(max, v));
  const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

  const sorted = [...allBalls].sort((a, b) => a.seq - b.seq);
  const timeline: WinProbabilityPoint[] = [];

  let inn1Score = 0;
  let inn1Wkts = 0;
  let inn1Legal = 0;
  let inn2Score = 0;
  let inn2Wkts = 0;
  let inn2Legal = 0;
  let prevTeamAPct = 50;

  for (const ball of sorted) {
    const { battingTeam, bowlingTeam } = getInningsTeams(match, ball.innings);
    const totalBallRuns = ball.runs + ball.extras;
    let battingWinPct = 50;
    let scoreLabel = '';
    let overLabel = '';

    if (ball.innings === 1) {
      inn1Score += totalBallRuns;
      if (ball.wicket) inn1Wkts += 1;
      if (ball.legal) inn1Legal += 1;

      const overStr = formatOvers(inn1Legal);
      scoreLabel = `${inn1Score}/${inn1Wkts}`;
      overLabel = `I1 ${overStr}`;

      const expectedAtStage = (inn1Legal / maxBalls) * parTotal;
      const runDelta = inn1Score - expectedAtStage;
      const expectedWkts = (inn1Legal / maxBalls) * 6;
      const wktAdvantage = (expectedWkts - inn1Wkts) * 6.5;
      battingWinPct = Math.round(clamp(sigmoid((runDelta + wktAdvantage) / 28) * 100, 12, 88));
    } else {
      inn2Score += totalBallRuns;
      if (ball.wicket) inn2Wkts += 1;
      if (ball.legal) inn2Legal += 1;

      const overStr = formatOvers(inn2Legal);
      scoreLabel = `${inn2Score}/${inn2Wkts}`;
      overLabel = `I2 ${overStr}`;

      const target = innings1Runs + 1;
      const runsNeeded = target - inn2Score;
      const ballsLeft = maxBalls - inn2Legal;
      const wktsLeft = 10 - inn2Wkts;

      if (runsNeeded <= 0) {
        battingWinPct = 100;
      } else if (ballsLeft <= 0 || wktsLeft <= 0) {
        battingWinPct = 0;
      } else {
        const crr = inn2Legal > 0 ? (inn2Score * 6) / inn2Legal : 8;
        const rrr = (runsNeeded * 6) / ballsLeft;
        const rateGap = crr - rrr;
        const resourceFactor = (wktsLeft - 5) * 0.34;
        const urgencyFactor = ballsLeft < 24 && runsNeeded > ballsLeft * 1.8 ? -1.1 : 0;
        const pressure = ((runsNeeded - ballsLeft * 1.35) / Math.max(12, ballsLeft * 0.4)) * -0.55;
        battingWinPct = Math.round(clamp(sigmoid(rateGap * 0.35 + resourceFactor + urgencyFactor + pressure) * 100, 2, 98));
      }
    }

    const teamAPct = battingTeam === teamA ? battingWinPct : 100 - battingWinPct;
    const teamBPct = 100 - teamAPct;
    const delta = teamAPct - prevTeamAPct;

    let turningPoint: string | null = null;
    if (ball.wicket) {
      turningPoint = `Wicket: ${ball.batter} out (${overLabel})`;
    } else if (Math.abs(delta) >= 6) {
      turningPoint = `${ball.runs === 6 ? 'SIX' : ball.runs === 4 ? 'FOUR' : 'Swing'}: ${ball.batter} (${delta > 0 ? `${teamA} +${delta}%` : `${teamB} +${Math.abs(delta)}%`})`;
    } else if (ball.runs === 6 && Math.abs(delta) >= 3) {
      turningPoint = `SIX by ${ball.batter} (${overLabel})`;
    }

    timeline.push({
      seq: ball.seq,
      innings: ball.innings,
      overLabel,
      scoreLabel,
      battingTeam,
      bowlingTeam,
      teamAPct,
      teamBPct,
      delta,
      turningPoint,
    });

    prevTeamAPct = teamAPct;
  }

  const latest = timeline.length > 0 ? timeline[timeline.length - 1] : null;
  const teamAPct = latest ? latest.teamAPct : 50;
  const teamBPct = latest ? latest.teamBPct : 50;
  const favoredTeam = teamAPct === teamBPct ? 'Even' : teamAPct > teamBPct ? teamA : teamB;

  const turningPoints = timeline.filter((pt) => pt.turningPoint !== null).slice(-8).reverse();

  return {
    teamA,
    teamB,
    teamAPct,
    teamBPct,
    favoredTeam,
    timeline,
    turningPoints,
  };
}

export function computeInningsSummary(
  match: MatchRow,
  innings: 1 | 2,
  allBalls: BallRow[],
  target: number | null,
): InningsSummary {
  const { battingTeam, bowlingTeam } = getInningsTeams(match, innings);
  const balls = allBalls.filter((b) => b.innings === innings).sort((a, b) => a.seq - b.seq);

  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  const extrasBreakdown = { wides: 0, noBalls: 0, byes: 0, legByes: 0 };

  const batterMap = new Map<string, BatterStats>();
  const bowlerMap = new Map<string, BowlerStats>();
  const overMap = new Map<number, OverSummary>();
  const overBowlerRuns = new Map<string, { bowler: string; runs: number; legalBalls: number }>();

  const fallOfWickets: FallOfWicket[] = [];
  const partnerships: Partnership[] = [];
  let currentPartner: { batterA: string; batterB: string; runs: number; balls: number } | null = null;

  const phaseBounds = computePhaseBounds(Number(match.overs_limit));
  const phaseMap = new Map<PhaseStats['name'], { overRange: string; runs: number; wickets: number; legalBalls: number }>();
  for (const pb of phaseBounds) {
    phaseMap.set(pb.name, {
      overRange: `${pb.start}–${pb.end}`,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
    });
  }

  const ensureBatter = (name: string): BatterStats => {
    let b = batterMap.get(name);
    if (!b) {
      b = {
        name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        out: false,
        dismissal: null,
        isStriker: false,
        isNonStriker: false,
      };
      batterMap.set(name, b);
    }
    return b;
  };

  const ensureBowler = (name: string): BowlerStats => {
    let bw = bowlerMap.get(name);
    if (!bw) {
      bw = {
        name,
        overs: '0.0',
        balls: 0,
        maidens: 0,
        runs: 0,
        wickets: 0,
        economy: 0,
        wides: 0,
        noBalls: 0,
      };
      bowlerMap.set(name, bw);
    }
    return bw;
  };

  for (const ball of balls) {
    const totalBallRuns = ball.runs + ball.extras;
    runs += totalBallRuns;
    if (ball.legal) legalBalls += 1;
    if (ball.wicket) wickets += 1;

    if (ball.extra_type === 'wide') extrasBreakdown.wides += ball.extras;
    else if (ball.extra_type === 'no_ball') extrasBreakdown.noBalls += ball.extras;
    else if (ball.extra_type === 'bye') extrasBreakdown.byes += ball.extras;
    else if (ball.extra_type === 'leg_bye') extrasBreakdown.legByes += ball.extras;

    // Phase tracking
    const matchingPhase = phaseBounds.find((pb) => ball.over_no >= pb.start && ball.over_no <= pb.end);
    if (matchingPhase) {
      const pStats = phaseMap.get(matchingPhase.name)!;
      pStats.runs += totalBallRuns;
      if (ball.wicket) pStats.wickets += 1;
      if (ball.legal) pStats.legalBalls += 1;
    }

    // Partnership tracking
    const partnerA = ball.batter;
    const partnerB = ball.non_striker || 'Partner';
    if (!currentPartner) {
      currentPartner = { batterA: partnerA, batterB: partnerB, runs: 0, balls: 0 };
    }
    currentPartner.runs += totalBallRuns;
    if (ball.extra_type !== 'wide') {
      currentPartner.balls += 1;
    }

    // Batter stats
    const batter = ensureBatter(ball.batter);
    if (ball.non_striker) ensureBatter(ball.non_striker);
    batter.runs += ball.runs;
    if (ball.extra_type !== 'wide') {
      batter.balls += 1;
    }
    if (ball.runs === 4) batter.fours += 1;
    if (ball.runs === 6) batter.sixes += 1;
    if (ball.wicket) {
      const dismissedName = ball.dismissed_batter || ball.batter;
      const dismissed = ensureBatter(dismissedName);
      dismissed.out = true;
      dismissed.dismissal = ball.dismissal_type
        ? `${ball.dismissal_type} b ${ball.bowler}`
        : `out b ${ball.bowler}`;

      fallOfWickets.push({
        wicketNo: wickets,
        score: runs,
        overs: formatOvers(legalBalls),
        batter: dismissedName,
        bowler: ball.bowler,
        dismissalType: ball.dismissal_type,
        seq: ball.seq,
      });

      partnerships.push({
        batterA: currentPartner.batterA,
        batterB: currentPartner.batterB,
        runs: currentPartner.runs,
        balls: currentPartner.balls,
        active: false,
        wicketNo: wickets,
      });
      currentPartner = null;
    }

    // Bowler stats (byes/leg-byes not charged to bowler)
    const bowler = ensureBowler(ball.bowler);
    const bowlerConceded =
      ball.runs + (ball.extra_type === 'wide' || ball.extra_type === 'no_ball' ? ball.extras : 0);
    bowler.runs += bowlerConceded;
    if (ball.legal) bowler.balls += 1;
    if (ball.extra_type === 'wide') bowler.wides += 1;
    if (ball.extra_type === 'no_ball') bowler.noBalls += 1;
    if (ball.wicket && ball.dismissal_type !== 'run out') {
      bowler.wickets += 1;
    }

    // Track maiden overs
    const overKey = `${innings}-${ball.over_no}`;
    const ob = overBowlerRuns.get(overKey) ?? { bowler: ball.bowler, runs: 0, legalBalls: 0 };
    ob.runs += bowlerConceded;
    if (ball.legal) ob.legalBalls += 1;
    overBowlerRuns.set(overKey, ob);

    // Over summary
    let over = overMap.get(ball.over_no);
    if (!over) {
      over = {
        innings,
        overNo: ball.over_no,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        completed: false,
        bowler: ball.bowler,
        fours: 0,
        sixes: 0,
        summary: '',
        balls: [],
      };
      overMap.set(ball.over_no, over);
    }
    over.runs += totalBallRuns;
    if (ball.wicket) over.wickets += 1;
    if (ball.runs === 4) over.fours += 1;
    if (ball.runs === 6) over.sixes += 1;
    if (ball.legal) over.legalBalls += 1;
    over.completed = over.legalBalls >= 6;
    over.balls.push({
      seq: ball.seq,
      label: ballShortLabel(ball),
      runs: ball.runs,
      extras: ball.extras,
      extraType: ball.extra_type,
      wicket: ball.wicket,
      legal: ball.legal,
    });
  }

  // Push active unbroken partnership if one exists
  if (currentPartner && (currentPartner.runs > 0 || currentPartner.balls > 0)) {
    partnerships.push({
      batterA: currentPartner.batterA,
      batterB: currentPartner.batterB,
      runs: currentPartner.runs,
      balls: currentPartner.balls,
      active: true,
      wicketNo: wickets + 1,
    });
  }

  for (const ob of overBowlerRuns.values()) {
    if (ob.legalBalls >= 6 && ob.runs === 0) {
      const bw = bowlerMap.get(ob.bowler);
      if (bw) bw.maidens += 1;
    }
  }

  // Finalize derived rates and over summaries
  for (const b of batterMap.values()) {
    b.strikeRate = b.balls > 0 ? Number(((b.runs * 100) / b.balls).toFixed(1)) : 0;
  }
  for (const bw of bowlerMap.values()) {
    bw.overs = formatOvers(bw.balls);
    bw.economy = bw.balls > 0 ? Number(((bw.runs * 6) / bw.balls).toFixed(2)) : 0;
  }

  const overSummaries = Array.from(overMap.values())
    .sort((a, b) => a.overNo - b.overNo)
    .map((over) => ({
      ...over,
      summary: buildDeterministicOverSummary(over, battingTeam),
    }));

  const phases: PhaseStats[] = phaseBounds.map((pb) => {
    const raw = phaseMap.get(pb.name)!;
    return {
      name: pb.name,
      overRange: raw.overRange,
      runs: raw.runs,
      wickets: raw.wickets,
      legalBalls: raw.legalBalls,
      overs: formatOvers(raw.legalBalls),
      runRate: raw.legalBalls > 0 ? Number(((raw.runs * 6) / raw.legalBalls).toFixed(2)) : 0,
    };
  });

  const lastBall = balls.length > 0 ? balls[balls.length - 1] : null;
  let striker: string | null = null;
  let nonStriker: string | null = null;
  let currentBowler: string | null = null;

  if (lastBall) {
    currentBowler = lastBall.bowler;
    const totalRunsForRotation =
      lastBall.extra_type === 'wide' ? Math.max(0, lastBall.extras - 1) : lastBall.runs;
    const swapped = !lastBall.wicket && totalRunsForRotation % 2 === 1;
    const endOfOverSwap = lastBall.legal && lastBall.ball_no === 6;
    const netSwap = swapped !== endOfOverSwap;

    if (!lastBall.wicket) {
      if (netSwap && lastBall.non_striker) {
        striker = lastBall.non_striker;
        nonStriker = lastBall.batter;
      } else {
        striker = lastBall.batter;
        nonStriker = lastBall.non_striker;
      }
    } else {
      nonStriker = lastBall.non_striker;
      striker = null;
    }

    if (striker) {
      const sb = batterMap.get(striker);
      if (sb && !sb.out) sb.isStriker = true;
    }
    if (nonStriker) {
      const nsb = batterMap.get(nonStriker);
      if (nsb && !nsb.out) nsb.isNonStriker = true;
    }
  }

  const runRate = legalBalls > 0 ? Number(((runs * 6) / legalBalls).toFixed(2)) : 0;
  const extrasTotal =
    extrasBreakdown.wides + extrasBreakdown.noBalls + extrasBreakdown.byes + extrasBreakdown.legByes;

  let requiredRunRate: number | null = null;
  if (target !== null) {
    const remainingRuns = Math.max(0, target - runs);
    const remainingBalls = match.overs_limit * 6 - legalBalls;
    if (remainingRuns === 0) {
      requiredRunRate = 0;
    } else if (remainingBalls > 0) {
      requiredRunRate = Number(((remainingRuns * 6) / remainingBalls).toFixed(2));
    }
  }

  return {
    innings,
    battingTeam,
    bowlingTeam,
    runs,
    wickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    runRate,
    target,
    requiredRunRate,
    extrasTotal,
    extrasBreakdown,
    striker,
    nonStriker,
    currentBowler,
    batters: Array.from(batterMap.values()),
    bowlers: Array.from(bowlerMap.values()),
    overSummaries,
    fallOfWickets,
    partnerships,
    phases,
  };
}

export async function listMatches(): Promise<MatchDetail[]> {
  const db = getDb();
  const { rows } = await db.query<MatchRow>('SELECT * FROM matches ORDER BY created_at DESC');
  const details: MatchDetail[] = [];
  for (const row of rows) {
    details.push(await buildMatchDetail(row));
  }
  return details;
}

export async function getMatchDetail(matchId: string): Promise<MatchDetail> {
  const db = getDb();
  const { rows } = await db.query<MatchRow>('SELECT * FROM matches WHERE id = $1', [matchId]);
  if (rows.length === 0) {
    throw new ApiError(404, `Match '${matchId}' not found.`, 'MATCH_NOT_FOUND');
  }
  return buildMatchDetail(rows[0]);
}

export async function buildMatchDetail(match: MatchRow): Promise<MatchDetail> {
  const db = getDb();
  const { rows: balls } = await db.query<BallRow>(
    'SELECT * FROM balls WHERE match_id = $1 ORDER BY seq ASC',
    [match.id],
  );

  const normalizedBalls: BallRow[] = balls.map((b) => ({
    ...b,
    seq: Number(b.seq),
    innings: Number(b.innings) as 1 | 2,
    over_no: Number(b.over_no),
    ball_no: Number(b.ball_no),
    runs: Number(b.runs),
    extras: Number(b.extras),
    created_at: new Date(b.created_at).toISOString(),
  }));

  const innings1 = computeInningsSummary(match, 1, normalizedBalls, null);
  const target = match.current_innings === 2 || innings1.legalBalls > 0 ? innings1.runs + 1 : null;
  const innings2 = computeInningsSummary(
    match,
    2,
    normalizedBalls,
    match.current_innings === 2 ? innings1.runs + 1 : target,
  );

  const winProbability = computeWinProbabilityTimeline(match, normalizedBalls, innings1.runs);

  const activeSummary = match.current_innings === 2 ? innings2 : innings1;
  const activeBalls = normalizedBalls.filter((b) => b.innings === match.current_innings);
  const completedOvers = Math.floor(activeSummary.legalBalls / 6);
  const ballsInCurrentOver = activeSummary.legalBalls % 6;

  let currentOverNo = completedOvers + 1;
  let hasBallInCurrentOver = false;

  if (activeBalls.length > 0) {
    const lastActive = activeBalls[activeBalls.length - 1];
    if (lastActive.legal && lastActive.ball_no >= 6) {
      currentOverNo = lastActive.over_no + 1;
      hasBallInCurrentOver = false;
    } else {
      currentOverNo = lastActive.over_no;
      hasBallInCurrentOver = true;
    }
  }

  const nextPredictableOver = Math.min(
    match.overs_limit,
    hasBallInCurrentOver ? currentOverNo + 1 : currentOverNo,
  );

  const lastSeq = normalizedBalls.length > 0 ? normalizedBalls[normalizedBalls.length - 1].seq : 0;

  return {
    id: match.id,
    team_a: match.team_a,
    team_b: match.team_b,
    status: match.status,
    current_innings: Number(match.current_innings) as 1 | 2,
    overs_limit: Number(match.overs_limit),
    toss_winner: match.toss_winner,
    toss_decision: match.toss_decision,
    result_summary: match.result_summary,
    last_seq: lastSeq,
    created_at: new Date(match.created_at).toISOString(),
    updated_at: new Date(match.updated_at).toISOString(),
    innings: { 1: innings1, 2: innings2 },
    winProbability,
    active: {
      innings: Number(match.current_innings) as 1 | 2,
      battingTeam: activeSummary.battingTeam,
      bowlingTeam: activeSummary.bowlingTeam,
      runs: activeSummary.runs,
      wickets: activeSummary.wickets,
      overs: activeSummary.overs,
      completedOvers,
      currentOverNo: Math.min(match.overs_limit, currentOverNo),
      ballsInCurrentOver,
      runRate: activeSummary.runRate,
      target: match.current_innings === 2 ? innings1.runs + 1 : null,
      requiredRunRate: match.current_innings === 2 ? innings2.requiredRunRate : null,
      striker: activeSummary.striker,
      nonStriker: activeSummary.nonStriker,
      currentBowler: activeSummary.currentBowler,
      nextPredictableOver,
      predictionLockedForCurrentOver: hasBallInCurrentOver,
    },
    recentBalls: normalizedBalls.slice(-18).reverse(),
  };
}

export async function getBallsSince(matchId: string, sinceSeq = 0, limit = 500): Promise<BallRow[]> {
  const db = getDb();
  const matchCheck = await db.query('SELECT id FROM matches WHERE id = $1', [matchId]);
  if (matchCheck.rows.length === 0) {
    throw new ApiError(404, `Match '${matchId}' not found.`, 'MATCH_NOT_FOUND');
  }

  const safeSince = Number.isFinite(sinceSeq) && sinceSeq >= 0 ? Math.floor(sinceSeq) : 0;
  const safeLimit = Math.min(1000, Math.max(1, Math.floor(limit)));

  const { rows } = await db.query<BallRow>(
    `SELECT * FROM balls
     WHERE match_id = $1 AND seq > $2
     ORDER BY seq ASC
     LIMIT $3`,
    [matchId, safeSince, safeLimit],
  );

  return rows.map((b) => ({
    ...b,
    seq: Number(b.seq),
    innings: Number(b.innings) as 1 | 2,
    over_no: Number(b.over_no),
    ball_no: Number(b.ball_no),
    runs: Number(b.runs),
    extras: Number(b.extras),
    created_at: new Date(b.created_at).toISOString(),
  }));
}
