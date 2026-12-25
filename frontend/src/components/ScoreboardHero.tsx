import { Activity, CircleDot, Target } from 'lucide-react';
import type { MatchDetail } from '../types';
import { teamCode, teamColor } from '../lib/format';

export function ScoreboardHero({ match }: { match: MatchDetail }) {
  const active = match.active;
  const inn1 = match.innings[1];
  const isLive = match.status === 'live';

  const statusPill = () => {
    if (match.status === 'live') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-live-dot" />
          Live • Innings {active.innings}
        </span>
      );
    }
    if (match.status === 'paused') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
          Paused
        </span>
      );
    }
    if (match.status === 'completed') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/40 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
          Completed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-600 bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
        {match.status}
      </span>
    );
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-[#1d2c46] bg-[#0b1322] shadow-xl">
      {/* Top match strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#18243b] bg-[#0e172a] px-5 py-3">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          {statusPill()}
          <span className="font-semibold text-slate-200">
            {match.team_a} vs {match.team_b}
          </span>
          <span className="text-slate-500">•</span>
          <span className="text-slate-400">T20 Demo Match ({match.overs_limit} overs)</span>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-400 tabular-nums">
          <span>Match ID: {match.id}</span>
          <span>Seq #{match.last_seq}</span>
        </div>
      </div>

      {/* Main scoreboard body */}
      <div className="grid gap-6 p-5 lg:grid-cols-12 lg:items-center lg:p-6">
        <div className="lg:col-span-7">
          <div className="flex items-center gap-3">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-xs font-extrabold tracking-wide text-slate-950"
              style={{ backgroundColor: teamColor(active.battingTeam) }}
            >
              {teamCode(active.battingTeam)}
            </span>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                {active.battingTeam} Batting
              </p>
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="font-mono text-4xl font-bold tracking-tight text-white tabular-nums sm:text-5xl">
                  {active.runs}/{active.wickets}
                </span>
                <span className="font-mono text-lg font-medium text-slate-300 tabular-nums">
                  ({active.overs} / {match.overs_limit})
                </span>
              </div>
            </div>
          </div>

          {match.current_innings === 2 && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
              <span>
                {inn1.battingTeam} 1st Inns:{' '}
                <strong className="font-mono text-white">
                  {inn1.runs}/{inn1.wickets}
                </strong>{' '}
                ({inn1.overs})
              </span>
              {active.target !== null && (
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <Target className="h-3.5 w-3.5" />
                  Target <strong className="font-mono">{active.target}</strong>
                  {' • '}Need{' '}
                  <strong className="font-mono">{Math.max(0, active.target - active.runs)}</strong> off{' '}
                  <strong className="font-mono">
                    {Math.max(0, match.overs_limit * 6 - match.innings[2].legalBalls)}
                  </strong>{' '}
                  balls
                </span>
              )}
            </div>
          )}

          {match.result_summary && (
            <div className="mt-3 inline-flex items-center rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-sm font-semibold text-emerald-300">
              {match.result_summary}
            </div>
          )}
        </div>

        {/* Metrics & crease summary */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-5">
          <div className="rounded-xl border border-[#1b2840] bg-[#0f182a] p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
              <Activity className="h-3.5 w-3.5 text-emerald-400" />
              CRR
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
              {active.runRate.toFixed(2)}
            </div>
          </div>

          <div className="rounded-xl border border-[#1b2840] bg-[#0f182a] p-3.5">
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              {active.requiredRunRate !== null ? 'Req RR' : 'Over'}
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
              {active.requiredRunRate !== null ? active.requiredRunRate.toFixed(2) : active.currentOverNo}
            </div>
          </div>

          <div className="col-span-2 rounded-xl border border-[#1b2840] bg-[#0f182a] p-3.5 sm:col-span-1">
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              {isLive ? 'Toss' : 'Status'}
            </div>
            <div className="mt-1 text-xs font-semibold leading-snug text-slate-200">
              {match.toss_winner
                ? `${teamCode(match.toss_winner)} opt ${match.toss_decision}`
                : match.status.toUpperCase()}
            </div>
          </div>

          <div className="col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1b2840] bg-[#0d1526] px-4 py-3 sm:col-span-3">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">At the crease</p>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                  <CircleDot className="h-3 w-3 text-emerald-400" />
                  {active.striker || 'Awaiting batter'}
                </span>
                <span className="text-slate-400">{active.nonStriker || '—'}</span>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Current bowler</p>
              <p className="mt-1 text-xs font-semibold text-slate-200">{active.currentBowler || '—'}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Live Win Probability Bar */}
      {match.winProbability && match.last_seq > 0 && (
        <div className="border-t border-[#18243b] bg-[#09101d] px-5 py-2.5">
          <div className="flex items-center justify-between text-[11px] font-semibold mb-1.5">
            <span style={{ color: teamColor(match.winProbability.teamA) }}>
              {teamCode(match.winProbability.teamA)} {match.winProbability.teamAPct}%
            </span>
            <span className="text-[10px] uppercase tracking-wider text-slate-500">
              Live Win Probability
            </span>
            <span style={{ color: teamColor(match.winProbability.teamB) }}>
              {teamCode(match.winProbability.teamB)} {match.winProbability.teamBPct}%
            </span>
          </div>
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#18243b]">
            <div
              className="h-full transition-all duration-500"
              style={{
                width: `${match.winProbability.teamAPct}%`,
                backgroundColor: teamColor(match.winProbability.teamA),
              }}
            />
            <div
              className="h-full transition-all duration-500"
              style={{
                width: `${match.winProbability.teamBPct}%`,
                backgroundColor: teamColor(match.winProbability.teamB),
              }}
            />
          </div>
        </div>
      )}
    </section>
  );
}
