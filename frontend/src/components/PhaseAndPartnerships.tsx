import { useState } from 'react';
import { GitCommitHorizontal, Users, BarChart3 } from 'lucide-react';
import type { MatchDetail } from '../types';

export function PhaseAndPartnerships({ match }: { match: MatchDetail }) {
  const [inningsNum, setInningsNum] = useState<1 | 2>(match.current_innings);
  const inn = match.innings[inningsNum];
  const inn1 = match.innings[1];
  const inn2 = match.innings[2];

  const maxPartnershipRuns = Math.max(10, ...inn.partnerships.map((p) => p.runs));

  return (
    <div className="space-y-4">
      {/* Phase Comparison Table (Innings 1 vs Innings 2) */}
      <div className="surface-card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-[#18243b] bg-[#0f182a] px-5 py-3">
          <BarChart3 className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-white">Phase Comparison</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#1a2740] text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4 font-medium">Phase</th>
                <th className="py-2.5 px-4 font-medium">Overs</th>
                <th className="py-2.5 px-4 text-right font-medium">{inn1.battingTeam} (I1)</th>
                <th className="py-2.5 px-4 text-right font-medium">RR</th>
                <th className="py-2.5 px-4 text-right font-medium">{inn2.battingTeam} (I2)</th>
                <th className="py-2.5 px-4 text-right font-medium">RR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#141f33]">
              {inn1.phases.map((p1, idx) => {
                const p2 = inn2.phases[idx];
                return (
                  <tr key={p1.name} className="hover:bg-[#111b2e]">
                    <td className="py-2.5 px-4 font-semibold text-white">{p1.name}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-400">{p1.overRange}</td>
                    <td className="py-2.5 px-4 text-right font-mono text-sky-300 tabular-nums">
                      {p1.legalBalls > 0 ? `${p1.runs}/${p1.wickets}` : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-300 tabular-nums">
                      {p1.legalBalls > 0 ? p1.runRate.toFixed(2) : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-emerald-300 tabular-nums">
                      {p2 && p2.legalBalls > 0 ? `${p2.runs}/${p2.wickets}` : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-300 tabular-nums">
                      {p2 && p2.legalBalls > 0 ? p2.runRate.toFixed(2) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Innings selector for FOW & Partnerships */}
      <div className="surface-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#18243b] bg-[#0f182a] px-5 py-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">Fall of Wickets &amp; Partnerships</h3>
          </div>
          <div className="inline-flex rounded-lg border border-[#1d2b44] bg-[#0a101d] p-0.5">
            {([1, 2] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setInningsNum(n)}
                className={`rounded-md px-3 py-1 text-[11px] font-semibold transition-colors ${
                  inningsNum === n ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {match.innings[n].battingTeam}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-5 p-5 lg:grid-cols-2">
          {/* Fall of Wickets */}
          <div>
            <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <GitCommitHorizontal className="h-3.5 w-3.5 text-rose-400" />
              Fall of Wickets ({inn.fallOfWickets.length})
            </div>
            {inn.fallOfWickets.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#243450] p-4 text-xs text-slate-500">
                No wickets fallen in this innings yet.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {inn.fallOfWickets.map((fw) => (
                  <div
                    key={fw.seq}
                    className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs"
                  >
                    <div className="font-mono font-bold text-rose-200 tabular-nums">
                      {fw.score}-{fw.wicketNo}{' '}
                      <span className="text-[10px] font-normal text-rose-300/80">({fw.overs} ov)</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-300">{fw.batter}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Partnerships */}
          <div>
            <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Partnerships ({inn.partnerships.length})
            </div>
            {inn.partnerships.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#243450] p-4 text-xs text-slate-500">
                No partnerships recorded yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {[...inn.partnerships].reverse().map((ps, idx) => (
                  <div key={`${ps.wicketNo}-${idx}`} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-medium text-slate-200">
                        {ps.batterA} &amp; {ps.batterB}
                        {ps.active && (
                          <span className="ml-1.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-emerald-300">
                            Active
                          </span>
                        )}
                      </span>
                      <span className="ml-2 shrink-0 font-mono font-bold text-white tabular-nums">
                        {ps.runs} <span className="text-[10px] font-normal text-slate-400">({ps.balls}b)</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#18243b]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          ps.active ? 'bg-emerald-400' : 'bg-sky-400/75'
                        }`}
                        style={{ width: `${Math.max(4, (ps.runs / maxPartnershipRuns) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
