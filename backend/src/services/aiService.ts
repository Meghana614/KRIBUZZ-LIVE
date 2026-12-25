import { env } from '../config/env.js';
import type { BallRow, MatchDetail } from '../db/types.js';
import { logger } from '../utils/logger.js';

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

interface GroqChatResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

async function callGroq(
  messages: Array<{ role: 'system' | 'user'; content: string }>,
  options: { temperature?: number; maxTokens?: number; jsonMode?: boolean; timeoutMs?: number } = {},
): Promise<string | null> {
  const apiKey = process.env.GROQ_API_KEY ?? env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL ?? env.GROQ_MODEL;

  if (!apiKey || apiKey.trim().length < 8) {
    return null;
  }

  try {
    const body: Record<string, unknown> = {
      model,
      messages,
      temperature: options.temperature ?? 0.3,
      max_tokens: options.maxTokens ?? 180,
    };
    if (options.jsonMode) {
      body.response_format = { type: 'json_object' };
    }

    const res = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(options.timeoutMs ?? 6000),
    });

    if (!res.ok) {
      logger.warn('Groq API returned non-OK status', { status: res.status });
      return null;
    }

    const data = (await res.json()) as GroqChatResponse;
    const content = data.choices?.[0]?.message?.content?.trim();
    return content && content.length > 0 ? content : null;
  } catch (err) {
    logger.warn('Groq API request failed; falling back gracefully', {
      error: err instanceof Error ? err.message : 'unknown',
    });
    return null;
  }
}

export function buildFallbackCommentary(
  ball: {
    over_no: number;
    ball_no: number;
    batter: string;
    bowler: string;
    runs: number;
    extras: number;
    extra_type: BallRow['extra_type'];
    wicket: boolean;
    dismissal_type: string | null;
  },
  scoreLine: { runs: number; wickets: number; battingTeam: string },
): string {
  const overLabel = `${ball.over_no - 1}.${ball.ball_no}`;
  const scoreSuffix = `${scoreLine.battingTeam} ${scoreLine.runs}/${scoreLine.wickets}`;

  if (ball.wicket) {
    const how = ball.dismissal_type ? ` (${ball.dismissal_type})` : '';
    return `${overLabel}: WICKET! ${ball.bowler} dismisses ${ball.batter}${how}. ${scoreSuffix}.`;
  }
  if (ball.extra_type === 'wide') {
    return `${overLabel}: Wide from ${ball.bowler}, ${ball.extras} extra${ball.extras === 1 ? '' : 's'} added. ${scoreSuffix}.`;
  }
  if (ball.extra_type === 'no_ball') {
    const batNote = ball.runs > 0 ? ` and ${ball.batter} scores ${ball.runs}` : '';
    return `${overLabel}: No-ball by ${ball.bowler}${batNote}; ${ball.extras} extra run. ${scoreSuffix}.`;
  }
  if (ball.extra_type === 'leg_bye') {
    return `${overLabel}: Leg bye! ${ball.extras} run${ball.extras === 1 ? '' : 's'} taken off ${ball.bowler}. ${scoreSuffix}.`;
  }
  if (ball.extra_type === 'bye') {
    return `${overLabel}: Bye! ${ball.extras} extra run${ball.extras === 1 ? '' : 's'} off ${ball.bowler}. ${scoreSuffix}.`;
  }
  if (ball.runs === 6) {
    return `${overLabel}: SIX! ${ball.batter} sends ${ball.bowler} soaring over the ropes. ${scoreSuffix}.`;
  }
  if (ball.runs === 4) {
    return `${overLabel}: FOUR! Crisp boundary by ${ball.batter} off ${ball.bowler}. ${scoreSuffix}.`;
  }
  if (ball.runs === 0) {
    return `${overLabel}: Dot ball — tight delivery from ${ball.bowler} to ${ball.batter}. ${scoreSuffix}.`;
  }
  return `${overLabel}: ${ball.batter} takes ${ball.runs} run${ball.runs === 1 ? '' : 's'} off ${ball.bowler}. ${scoreSuffix}.`;
}

export async function generateAiCommentary(
  ball: BallRow,
  context: { battingTeam: string; bowlingTeam: string; totalRuns: number; totalWickets: number; overs: string },
): Promise<{ commentary: string; source: 'groq' | 'fallback' }> {
  const fallback = buildFallbackCommentary(ball, {
    runs: context.totalRuns,
    wickets: context.totalWickets,
    battingTeam: context.battingTeam,
  });

  const factPayload = {
    battingTeam: context.battingTeam,
    bowlingTeam: context.bowlingTeam,
    over: `${ball.over_no - 1}.${ball.ball_no}`,
    batter: ball.batter,
    bowler: ball.bowler,
    runsOffBat: ball.runs,
    extras: ball.extras,
    extraType: ball.extra_type,
    wicket: ball.wicket,
    dismissalType: ball.dismissal_type,
    scoreAfterBall: `${context.totalRuns}/${context.totalWickets}`,
    oversAfterBall: context.overs,
  };

  const result = await callGroq(
    [
      {
        role: 'system',
        content:
          'You are a concise, professional cricket commentator. Write EXACTLY one crisp commentary sentence describing the delivery using ONLY the supplied JSON facts. Do NOT invent runs, wickets, players, shots, fielders, or events not implied by the data.',
      },
      {
        role: 'user',
        content: `Delivery facts: ${JSON.stringify(factPayload)}`,
      },
    ],
    { temperature: 0.4, maxTokens: 70, timeoutMs: 4500 },
  );

  if (!result) {
    return { commentary: fallback, source: 'fallback' };
  }

  // Keep it to a single clean sentence and cap length.
  const cleaned = result.replace(/^["']|["']$/g, '').replace(/\s+/g, ' ').trim();
  if (!cleaned || cleaned.length < 10) {
    return { commentary: fallback, source: 'fallback' };
  }
  return { commentary: cleaned.slice(0, 260), source: 'groq' };
}

export interface ModerationResult {
  allowed: boolean;
  reason: string;
  source: 'groq' | 'fallback';
}

// Conservative baseline safety filter used both as pre-check and as AI-outage fallback.
const BLOCKED_PATTERNS: Array<{ regex: RegExp; reason: string }> = [
  { regex: /\b(fuck|shit|bitch|bastard|asshole|dickhead|motherfucker|cunt|whore|slut)\b/i, reason: 'Please avoid profanity or offensive language.' },
  { regex: /\b(idiot|moron|stupid\s+fool|loser\s+trash|kill\s+yourself|kys|go\s+die)\b/i, reason: 'Personal insults and harmful language are not allowed in fan chat.' },
  { regex: /\b(nigger|nigga|faggot|retard|chink|paki|kike)\b/i, reason: 'Hate speech and slurs are strictly prohibited.' },
  { regex: /\b(i\s+will\s+kill|bomb\s+threat|shoot\s+you|murder\s+you|rape)\b/i, reason: 'Threats and violent content are not permitted.' },
  { regex: /(https?:\/\/\S+|bit\.ly\/\S+|t\.me\/\S+)/i, reason: 'External promotional links are blocked to keep fan chat spam-free.' },
  { regex: /(.)\1{9,}/, reason: 'Please avoid spamming repeated characters.' },
];

export function fallbackModeration(message: string): ModerationResult {
  for (const rule of BLOCKED_PATTERNS) {
    if (rule.regex.test(message)) {
      return { allowed: false, reason: rule.reason, source: 'fallback' };
    }
  }
  return { allowed: true, reason: 'Approved by safety check.', source: 'fallback' };
}

export async function moderateChatMessage(message: string): Promise<ModerationResult> {
  // Fast local safety check catches obvious abuse/spam even when Groq is offline or slow.
  const preCheck = fallbackModeration(message);
  if (!preCheck.allowed) {
    return preCheck;
  }

  const aiResponse = await callGroq(
    [
      {
        role: 'system',
        content:
          'You are a strict, fair sports fan-chat moderator. Allow enthusiastic cricket banter (like cheering teams, debating strategy, expressing disappointment). Reject hate speech, slurs, profanity, harassment, personal abuse, threats, sexual content, or spam. Reply ONLY with valid JSON: {"allowed": true|false, "reason": "short friendly explanation"}.',
      },
      {
        role: 'user',
        content: `Moderate this fan chat message: ${JSON.stringify(message)}`,
      },
    ],
    { temperature: 0, maxTokens: 90, jsonMode: true, timeoutMs: 4500 },
  );

  if (!aiResponse) {
    return preCheck;
  }

  try {
    const parsed = JSON.parse(aiResponse) as { allowed?: unknown; reason?: unknown };
    if (typeof parsed.allowed === 'boolean') {
      return {
        allowed: parsed.allowed,
        reason:
          typeof parsed.reason === 'string' && parsed.reason.trim()
            ? parsed.reason.trim().slice(0, 200)
            : parsed.allowed
              ? 'Approved.'
              : 'Message violates community guidelines.',
        source: 'groq',
      };
    }
  } catch {
    logger.warn('Failed to parse Groq moderation JSON; using fallback moderation');
  }

  return preCheck;
}

export interface AskMatchResult {
  answer: string;
  supported: boolean;
  source: 'groq' | 'fallback';
  factsUsed: Record<string, unknown>;
}

function buildVerifiedContext(match: MatchDetail) {
  const active = match.active;
  const inn1 = match.innings[1];
  const inn2 = match.innings[2];
  const allBatters = [...inn1.batters, ...inn2.batters];
  const allBowlers = [...inn1.bowlers, ...inn2.bowlers];

  const highestScorer = allBatters.length > 0
    ? [...allBatters].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0]
    : null;

  const topBowler = allBowlers.length > 0
    ? [...allBowlers].sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)[0]
    : null;

  return {
    matchId: match.id,
    teams: `${match.team_a} vs ${match.team_b}`,
    status: match.status,
    oversLimit: match.overs_limit,
    result: match.result_summary,
    currentInnings: active.innings,
    battingTeam: active.battingTeam,
    bowlingTeam: active.bowlingTeam,
    currentScore: `${active.runs}/${active.wickets}`,
    runs: active.runs,
    wickets: active.wickets,
    oversCompleted: active.overs,
    runRate: active.runRate,
    target: active.target,
    requiredRunRate: active.requiredRunRate,
    striker: active.striker,
    nonStriker: active.nonStriker,
    currentBowler: active.currentBowler,
    innings1: {
      team: inn1.battingTeam,
      score: `${inn1.runs}/${inn1.wickets}`,
      overs: inn1.overs,
      runRate: inn1.runRate,
      extras: inn1.extrasTotal,
      batters: inn1.batters.map((b) => ({
        name: b.name,
        runs: b.runs,
        balls: b.balls,
        fours: b.fours,
        sixes: b.sixes,
        strikeRate: b.strikeRate,
        out: b.out,
      })),
      bowlers: inn1.bowlers.map((bw) => ({
        name: bw.name,
        overs: bw.overs,
        runs: bw.runs,
        wickets: bw.wickets,
        economy: bw.economy,
      })),
    },
    innings2: {
      team: inn2.battingTeam,
      score: `${inn2.runs}/${inn2.wickets}`,
      overs: inn2.overs,
      runRate: inn2.runRate,
      extras: inn2.extrasTotal,
      batters: inn2.batters.map((b) => ({
        name: b.name,
        runs: b.runs,
        balls: b.balls,
        fours: b.fours,
        sixes: b.sixes,
        strikeRate: b.strikeRate,
        out: b.out,
      })),
      bowlers: inn2.bowlers.map((bw) => ({
        name: bw.name,
        overs: bw.overs,
        runs: bw.runs,
        wickets: bw.wickets,
        economy: bw.economy,
      })),
    },
    highestScorer: highestScorer
      ? { name: highestScorer.name, runs: highestScorer.runs, balls: highestScorer.balls }
      : null,
    topWicketTaker: topBowler
      ? { name: topBowler.name, wickets: topBowler.wickets, overs: topBowler.overs, runs: topBowler.runs }
      : null,
    totalBallsRecorded: match.last_seq,
  };
}

function answerFromVerifiedFacts(question: string, facts: ReturnType<typeof buildVerifiedContext>): AskMatchResult {
  const q = question.toLowerCase().trim();
  const hasAnyBalls = facts.totalBallsRecorded > 0;

  // Detect clearly unsupported / external questions
  const unsupportedPatterns = [
    /\b(weather|rain|pitch report|stadium|crowd attendance|ticket|umpire|ipl|world cup|who will win|predict|next ball|tomorrow|yesterday|prime minister|president|stock|recipe|code|joke|capital of)\b/i,
  ];
  if (unsupportedPatterns.some((re) => re.test(q))) {
    return {
      answer: `I can only answer questions supported by live match statistics recorded in the database for ${facts.teams}. That question isn't covered by the available match data.`,
      supported: false,
      source: 'fallback',
      factsUsed: { teams: facts.teams, totalBallsRecorded: facts.totalBallsRecorded },
    };
  }

  // Specific player lookup (batter or bowler)
  const allBatters = [...facts.innings1.batters, ...facts.innings2.batters];
  const allBowlers = [...facts.innings1.bowlers, ...facts.innings2.bowlers];

  const matchedBatter = allBatters.find(
    (b) => q.includes(b.name.toLowerCase()) || q.includes(b.name.toLowerCase().split(' ').slice(-1)[0]),
  );
  if (matchedBatter && (q.includes('score') || q.includes('run') || q.includes('bat') || q.includes('four') || q.includes('six') || q.includes('strike'))) {
    return {
      answer: `${matchedBatter.name} has scored ${matchedBatter.runs} run${matchedBatter.runs === 1 ? '' : 's'} off ${matchedBatter.balls} ball${matchedBatter.balls === 1 ? '' : 's'} (${matchedBatter.fours} fours, ${matchedBatter.sixes} sixes, SR ${matchedBatter.strikeRate})${matchedBatter.out ? ' and is out.' : ' and is currently not out.'}`,
      supported: true,
      source: 'fallback',
      factsUsed: { player: matchedBatter },
    };
  }

  const matchedBowler = allBowlers.find(
    (bw) => q.includes(bw.name.toLowerCase()) || q.includes(bw.name.toLowerCase().split(' ').slice(-1)[0]),
  );
  if (matchedBowler && (q.includes('wicket') || q.includes('bowl') || q.includes('economy') || q.includes('figure') || q.includes('over'))) {
    return {
      answer: `${matchedBowler.name} has figures of ${matchedBowler.wickets}/${matchedBowler.runs} in ${matchedBowler.overs} overs (economy ${matchedBowler.economy}).`,
      supported: true,
      source: 'fallback',
      factsUsed: { bowler: matchedBowler },
    };
  }

  if (q.includes('highest scorer') || q.includes('top scorer') || q.includes('most runs') || q.includes('leading scorer')) {
    if (!hasAnyBalls || !facts.highestScorer) {
      return {
        answer: 'No deliveries have been recorded yet, so there is no highest scorer available.',
        supported: true,
        source: 'fallback',
        factsUsed: { totalBallsRecorded: facts.totalBallsRecorded },
      };
    }
    return {
      answer: `${facts.highestScorer.name} is the highest scorer with ${facts.highestScorer.runs} run${facts.highestScorer.runs === 1 ? '' : 's'} off ${facts.highestScorer.balls} ball${facts.highestScorer.balls === 1 ? '' : 's'}.`,
      supported: true,
      source: 'fallback',
      factsUsed: { highestScorer: facts.highestScorer },
    };
  }

  if (q.includes('most wickets') || q.includes('top bowler') || q.includes('leading wicket') || q.includes('best bowler')) {
    if (!hasAnyBalls || !facts.topWicketTaker) {
      return {
        answer: 'No bowling figures have been recorded yet.',
        supported: true,
        source: 'fallback',
        factsUsed: { totalBallsRecorded: facts.totalBallsRecorded },
      };
    }
    if (facts.topWicketTaker.wickets === 0) {
      return {
        answer: `No wickets have fallen yet. ${facts.topWicketTaker.name} currently has the best economy (${facts.innings1.bowlers.concat(facts.innings2.bowlers).find((b) => b.name === facts.topWicketTaker?.name)?.economy ?? 0}) in ${facts.topWicketTaker.overs} overs.`,
        supported: true,
        source: 'fallback',
        factsUsed: { topWicketTaker: facts.topWicketTaker },
      };
    }
    return {
      answer: `${facts.topWicketTaker.name} leads with ${facts.topWicketTaker.wickets} wicket${facts.topWicketTaker.wickets === 1 ? '' : 's'} for ${facts.topWicketTaker.runs} runs in ${facts.topWicketTaker.overs} overs.`,
      supported: true,
      source: 'fallback',
      factsUsed: { topWicketTaker: facts.topWicketTaker },
    };
  }

  if (q.includes('wicket')) {
    return {
      answer: `${facts.battingTeam} have lost ${facts.wickets} wicket${facts.wickets === 1 ? '' : 's'} in innings ${facts.currentInnings} (score: ${facts.currentScore} in ${facts.oversCompleted} overs).`,
      supported: true,
      source: 'fallback',
      factsUsed: { battingTeam: facts.battingTeam, wickets: facts.wickets, oversCompleted: facts.oversCompleted },
    };
  }

  if (q.includes('run rate') || q.includes('rrr') || q.includes('crr')) {
    const reqNote =
      facts.requiredRunRate !== null ? ` Required run rate is ${facts.requiredRunRate} chasing ${facts.target}.` : '';
    return {
      answer: `${facts.battingTeam}'s current run rate is ${facts.runRate} (${facts.currentScore} in ${facts.oversCompleted} overs).${reqNote}`,
      supported: true,
      source: 'fallback',
      factsUsed: { runRate: facts.runRate, requiredRunRate: facts.requiredRunRate, target: facts.target },
    };
  }

  if (q.includes('over')) {
    return {
      answer: `${facts.oversCompleted} overs have been bowled in innings ${facts.currentInnings} (limit: ${facts.oversLimit} overs). Current score is ${facts.battingTeam} ${facts.currentScore}.`,
      supported: true,
      source: 'fallback',
      factsUsed: { oversCompleted: facts.oversCompleted, oversLimit: facts.oversLimit, currentScore: facts.currentScore },
    };
  }

  if (q.includes('score') || q.includes('status') || q.includes('summary') || q.includes('update')) {
    const targetInfo = facts.target !== null ? ` Target: ${facts.target} (RRR ${facts.requiredRunRate ?? 0}).` : '';
    const resultInfo = facts.result ? ` Result: ${facts.result}.` : '';
    return {
      answer: `${facts.teams} (${facts.status.toUpperCase()}): ${facts.battingTeam} are ${facts.currentScore} after ${facts.oversCompleted} overs (CRR ${facts.runRate}).${targetInfo}${resultInfo}`,
      supported: true,
      source: 'fallback',
      factsUsed: {
        battingTeam: facts.battingTeam,
        currentScore: facts.currentScore,
        oversCompleted: facts.oversCompleted,
        runRate: facts.runRate,
        target: facts.target,
      },
    };
  }

  if (q.includes('batter') || q.includes('crease') || q.includes('striker') || q.includes('bowler')) {
    if (!hasAnyBalls) {
      return {
        answer: 'No deliveries have been bowled yet, so no active batters or bowler are recorded.',
        supported: true,
        source: 'fallback',
        factsUsed: { totalBallsRecorded: 0 },
      };
    }
    return {
      answer: `At the crease: ${facts.striker ?? 'New batter coming in'} (striker) and ${facts.nonStriker ?? 'N/A'} (non-striker). Current bowler: ${facts.currentBowler ?? 'N/A'}.`,
      supported: true,
      source: 'fallback',
      factsUsed: { striker: facts.striker, nonStriker: facts.nonStriker, currentBowler: facts.currentBowler },
    };
  }

  return {
    answer: `I can only answer questions supported by the recorded statistics for ${facts.teams}. Try asking about the current score, wickets, run rate, overs completed, highest scorer, top bowler, or a specific player's stats.`,
    supported: false,
    source: 'fallback',
    factsUsed: { teams: facts.teams, currentScore: facts.currentScore },
  };
}

export async function askTheMatch(question: string, match: MatchDetail): Promise<AskMatchResult> {
  const facts = buildVerifiedContext(match);
  const fallback = answerFromVerifiedFacts(question, facts);

  const aiText = await callGroq(
    [
      {
        role: 'system',
        content: [
          'You are "Ask the Match", a grounded cricket analytics assistant for KRIKBUZZ LIVE.',
          'Answer ONLY using the verified JSON match statistics provided by the user.',
          'NEVER invent numbers, players, weather, predictions, historical records, or outside facts.',
          'If the question cannot be answered strictly from the JSON data, set "supported": false and politely refuse.',
          'Respond strictly as JSON: {"answer": "concise factual answer", "supported": true|false}.',
        ].join(' '),
      },
      {
        role: 'user',
        content: `Verified match data: ${JSON.stringify(facts)}\n\nQuestion: ${question}`,
      },
    ],
    { temperature: 0.1, maxTokens: 220, jsonMode: true, timeoutMs: 6000 },
  );

  if (!aiText) {
    return fallback;
  }

  try {
    const parsed = JSON.parse(aiText) as { answer?: unknown; supported?: unknown };
    if (typeof parsed.answer === 'string' && parsed.answer.trim()) {
      return {
        answer: parsed.answer.trim(),
        supported: typeof parsed.supported === 'boolean' ? parsed.supported : true,
        source: 'groq',
        factsUsed: {
          teams: facts.teams,
          currentScore: facts.currentScore,
          oversCompleted: facts.oversCompleted,
          runRate: facts.runRate,
        },
      };
    }
  } catch {
    logger.warn('Failed to parse Groq Ask-the-Match JSON; using grounded fallback');
  }

  return fallback;
}

export async function generateOverSummary(
  battingTeam: string,
  bowlingTeam: string,
  over: {
    innings: 1 | 2;
    overNo: number;
    runs: number;
    wickets: number;
    fours: number;
    sixes: number;
    bowler: string;
    summary: string;
    balls: Array<{ label: string }>;
  },
): Promise<{ summary: string; source: 'groq' | 'fallback' }> {
  const aiText = await callGroq(
    [
      {
        role: 'system',
        content:
          'You are a concise cricket broadcast analyst. Write 1–2 short sentences summarizing the over strictly using the provided JSON facts. Do NOT invent players, scores, shots, or events.',
      },
      {
        role: 'user',
        content: JSON.stringify({
          battingTeam,
          bowlingTeam,
          innings: over.innings,
          overNo: over.overNo,
          bowler: over.bowler,
          runsConceded: over.runs,
          wickets: over.wickets,
          fours: over.fours,
          sixes: over.sixes,
          deliveries: over.balls.map((b) => b.label),
        }),
      },
    ],
    { temperature: 0.35, maxTokens: 90, timeoutMs: 4500 },
  );

  if (!aiText || aiText.length < 12) {
    return { summary: over.summary, source: 'fallback' };
  }
  return { summary: aiText.replace(/^["']|["']$/g, '').trim(), source: 'groq' };
}
