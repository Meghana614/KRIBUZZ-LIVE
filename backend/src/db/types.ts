export type UserRole = 'fan' | 'admin';

export type MatchStatus = 'scheduled' | 'live' | 'innings_break' | 'completed' | 'paused';

export type ExtraType = 'wide' | 'no_ball' | 'bye' | 'leg_bye' | null;

export type PredictionBucket = '0-5' | '6-10' | '11+';

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string | Date;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface MatchRow {
  id: string;
  team_a: string;
  team_b: string;
  status: MatchStatus;
  current_innings: 1 | 2;
  overs_limit: number;
  toss_winner: string | null;
  toss_decision: string | null;
  result_summary: string | null;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface BallRow {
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
  created_at: string | Date;
}

export interface PredictionRow {
  id: string;
  match_id: string;
  user_id: string;
  innings: 1 | 2;
  over_no: number;
  bucket: PredictionBucket;
  actual_runs: number | null;
  points: number;
  scored: boolean;
  created_at: string | Date;
}

export interface ChatRow {
  id: string | number;
  match_id: string;
  user_id: string;
  message: string;
  moderation_status: 'approved' | 'flagged';
  created_at: string | Date;
  user_name?: string;
  user_role?: UserRole;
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
  recentBalls: BallRow[];
}
