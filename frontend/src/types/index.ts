export type UserRole = 'fan' | 'admin';
export type MatchStatus = 'scheduled' | 'live' | 'innings_break' | 'completed' | 'paused';
export type ExtraType = 'wide' | 'no_ball' | 'bye' | 'leg_bye' | null;
export type PredictionBucket = '0-5' | '6-10' | '11+';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface Ball {
  id: string | number;
  match_id: string;
  seq: number;
  innings: 1 | 2;
  over_no: number;
  ball_no: number;
  batter: string;
  non_striker: string | null;
  bowler: string;
  runs: number;
  extras: number;
  extra_type: ExtraType;
  wicket: boolean;
  dismissal_type: string | null;
  dismissed_batter: string | null;
  legal: boolean;
  commentary: string;
  created_at: string;
}

export interface BatterStats {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  out: boolean;
  dismissal: string | null;
  isStriker: boolean;
  isNonStriker: boolean;
}

export interface BowlerStats {
  name: string;
  overs: string;
  balls: number;
  maidens: number;
  runs: number;
  wickets: number;
  economy: number;
  wides: number;
  noBalls: number;
}

export interface OverSummary {
  innings: 1 | 2;
  overNo: number;
  runs: number;
  wickets: number;
  legalBalls: number;
  completed: boolean;
  bowler: string;
  fours: number;
  sixes: number;
  summary: string;
  balls: Array<{
    seq: number;
    label: string;
    runs: number;
    extras: number;
    extraType: ExtraType;
    wicket: boolean;
    legal: boolean;
  }>;
}

export interface FallOfWicket {
  wicketNo: number;
  score: number;
  overs: string;
  batter: string;
  bowler: string;
  dismissalType: string | null;
  seq: number;
}

export interface Partnership {
  batterA: string;
  batterB: string;
  runs: number;
  balls: number;
  active: boolean;
  wicketNo: number;
}

export interface PhaseStats {
  name: 'Powerplay' | 'Middle' | 'Death';
  overRange: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
}

export interface WinProbabilityPoint {
  seq: number;
  innings: 1 | 2;
  overLabel: string;
  scoreLabel: string;
  battingTeam: string;
  bowlingTeam: string;
  teamAPct: number;
  teamBPct: number;
  delta: number;
  turningPoint: string | null;
}

export interface InningsSummary {
  innings: 1 | 2;
  battingTeam: string;
  bowlingTeam: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  target: number | null;
  requiredRunRate: number | null;
  extrasTotal: number;
  extrasBreakdown: {
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
  };
  striker: string | null;
  nonStriker: string | null;
  currentBowler: string | null;
  batters: BatterStats[];
  bowlers: BowlerStats[];
  overSummaries: OverSummary[];
  fallOfWickets: FallOfWicket[];
  partnerships: Partnership[];
  phases: PhaseStats[];
}

export interface MatchDetail {
  id: string;
  team_a: string;
  team_b: string;
  status: MatchStatus;
  current_innings: 1 | 2;
  overs_limit: number;
  toss_winner: string | null;
  toss_decision: string | null;
  result_summary: string | null;
  last_seq: number;
  created_at: string;
  updated_at: string;
  innings: {
    1: InningsSummary;
    2: InningsSummary;
  };
  winProbability: {
    teamA: string;
    teamB: string;
    teamAPct: number;
    teamBPct: number;
    favoredTeam: string;
    timeline: WinProbabilityPoint[];
    turningPoints: WinProbabilityPoint[];
  };
  active: {
    innings: 1 | 2;
    battingTeam: string;
    bowlingTeam: string;
    runs: number;
    wickets: number;
    overs: string;
    completedOvers: number;
    currentOverNo: number;
    ballsInCurrentOver: number;
    runRate: number;
    target: number | null;
    requiredRunRate: number | null;
    striker: string | null;
    nonStriker: string | null;
    currentBowler: string | null;
    nextPredictableOver: number;
    predictionLockedForCurrentOver: boolean;
  };
  recentBalls: Ball[];
}

export interface Prediction {
  id: string;
  match_id: string;
  user_id: string;
  innings: 1 | 2;
  over_no: number;
  bucket: PredictionBucket;
  actual_runs: number | null;
  points: number;
  scored: boolean;
  created_at: string;
}

export interface PredictionBadge {
  id: string;
  label: string;
  tone: 'emerald' | 'amber' | 'sky' | 'rose';
}

export interface LeaderboardEntry {
  rank: number;
  user_id: string;
  name: string;
  total_points: number;
  total_predictions: number;
  scored_predictions: number;
  exact_hits: number;
  adjacent_hits: number;
  accuracy_pct: number;
  current_streak: number;
  best_streak: number;
  badges: PredictionBadge[];
}

export interface ChatMessage {
  id: number;
  match_id: string;
  user_id: string;
  username: string;
  role: UserRole;
  message: string;
  created_at: string;
}

export interface AdminStatus {
  simulator: {
    running: boolean;
    matchId: string;
    intervalMs: number;
    lastSeq: number;
    status: string;
  };
  realtime: {
    connectedClients: number;
  };
  ai: {
    provider: string;
    model: string;
    configured: boolean;
  };
  stats: {
    totalUsers: number;
    totalBalls: number;
    totalPredictions: number;
    totalChatMessages: number;
  };
  matchSummary: {
    id: string;
    teams: string;
    status: string;
    innings: number;
    score: string;
    runRate: number;
    lastSeq: number;
  };
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  created_at: string;
  predictions_count: number;
  total_points: number;
  chat_count: number;
}

export interface AskResponse {
  matchId: string;
  question: string;
  answer: string;
  supported: boolean;
  source: 'groq' | 'fallback';
  context: Record<string, unknown>;
  answeredAt: string;
}
