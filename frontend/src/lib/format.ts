import type { Ball, PredictionBucket } from '../types';

export function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return '';
  }
}

export function formatShortTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export function ballBadgeLabel(ball: Ball): string {
  if (ball.wicket) return 'W';
  if (ball.extra_type === 'wide') return ball.extras > 1 ? `${ball.extras}WD` : 'WD';
  if (ball.extra_type === 'no_ball') return ball.runs > 0 ? `${ball.runs}+NB` : 'NB';
  if (ball.extra_type === 'bye') return `${ball.extras}B`;
  if (ball.extra_type === 'leg_bye') return `${ball.extras}LB`;
  return String(ball.runs);
}

export function ballBadgeClasses(ball: Pick<Ball, 'wicket' | 'runs' | 'extra_type'>): string {
  if (ball.wicket) return 'bg-rose-500/20 text-rose-300 border-rose-500/50';
  if (ball.runs === 6) return 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold';
  if (ball.runs === 4) return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 font-bold';
  if (ball.extra_type === 'wide' || ball.extra_type === 'no_ball') {
    return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
  }
  if (ball.runs === 0 && !ball.extra_type) return 'bg-slate-800/80 text-slate-400 border-slate-700';
  return 'bg-sky-500/15 text-sky-200 border-sky-500/35';
}

export function bucketLabel(bucket: PredictionBucket): string {
  if (bucket === '0-5') return '0–5 runs';
  if (bucket === '6-10') return '6–10 runs';
  return '11+ runs';
}

export function teamCode(team: string): string {
  const map: Record<string, string> = {
    India: 'IND',
    Australia: 'AUS',
  };
  return map[team] ?? team.slice(0, 3).toUpperCase();
}

export function teamColor(team: string): string {
  if (team === 'India') return '#38bdf8';
  if (team === 'Australia') return '#facc15';
  return '#10b981';
}
