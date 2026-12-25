import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { TrendingUp, Zap } from 'lucide-react';
import type { MatchDetail } from '../types';
import { teamCode, teamColor } from '../lib/format';

export function WinProbabilityChart({ match }: { match: MatchDetail }) {
  const wp = match.winProbability;
  if (!wp) return null;

  const data = wp.timeline.map((pt) => ({
    label: pt.overLabel,
    score: pt.scoreLabel,
    [wp.teamA]: pt.teamAPct,
    [wp.teamB]: pt.teamBPct,
    turningPoint: pt.turningPoint,
  }));

  return (
    <div className="surface-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#18243b] bg-[#0f182a] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-emerald-400" />
          <div>
            <h3 className="text-sm font-semibold text-white">Live Win Probability</h3>
            <p className="text-[11px] text-slate-400">
              Ball-by-ball win% model based on target, wickets in hand, balls remaining &amp; run rate
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 font-mono text-xs font-bold tabular-nums">
          <span style={{ color: teamColor(wp.teamA) }}>
            {teamCode(wp.teamA)} {wp.teamAPct}%
          </span>
          <span className="text-slate-600">|</span>
          <span style={{ color: teamColor(wp.teamB) }}>
            {teamCode(wp.teamB)} {wp.teamBPct}%
          </span>
        </div>
      </div>

      {/* Live Split Meter */}
      <div className="px-5 pt-4">
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#18243b] flex">
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${wp.teamAPct}%`, backgroundColor: teamColor(wp.teamA) }}
          />
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${wp.teamBPct}%`, backgroundColor: teamColor(wp.teamB) }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
          <span>{wp.teamA}</span>
          <span className="font-medium text-emerald-300">
            {wp.favoredTeam === 'Even' ? 'Match Evenly Poised' : `${wp.favoredTeam} Favored`}
          </span>
          <span>{wp.teamB}</span>
        </div>
      </div>

      <div className="p-5">
        {data.length === 0 ? (
          <div className="flex h-48 items-center justify-center text-xs text-slate-500">
            Win probability chart activates after the first delivery.
          </div>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="winProbFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#18243b" />
                <XAxis dataKey="label" stroke="#64748b" fontSize={10} tickLine={false} minTickGap={24} />
                <YAxis domain={[0, 100]} stroke="#64748b" fontSize={10} tickLine={false} unit="%" />
                <ReferenceLine y={50} stroke="#475569" strokeDasharray="4 4" />
                <Tooltip
                  contentStyle={{
                    background: '#0d1424',
                    border: '1px solid #243450',
                    borderRadius: '0.5rem',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey={wp.teamA}
                  stroke="#38bdf8"
                  strokeWidth={2.2}
                  fill="url(#winProbFill)"
                />
                <Area
                  type="monotone"
                  dataKey={wp.teamB}
                  stroke="#facc15"
                  strokeWidth={1.8}
                  fillOpacity={0}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Turning Points */}
      {wp.turningPoints.length > 0 && (
        <div className="border-t border-[#18243b] bg-[#0a101d] px-5 py-3.5">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
            <Zap className="h-3.5 w-3.5" />
            Key Turning Points
          </div>
          <div className="flex flex-wrap gap-2">
            {wp.turningPoints.map((tp) => (
              <span
                key={tp.seq}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] ${
                  tp.turningPoint?.startsWith('Wicket')
                    ? 'border-rose-500/35 bg-rose-500/10 text-rose-200'
                    : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                }`}
              >
                <span className="font-mono text-[10px] opacity-75">{tp.scoreLabel}</span>
                <span>{tp.turningPoint}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
