import { useState } from 'react';
import { CircleDot } from 'lucide-react';
import type { MatchDetail } from '../types';

export function BattingBowlingTables({ match }: { match: MatchDetail }) {
  const [selectedInnings, setSelectedInnings] = useState<1 | 2>(match.current_innings);
  const inn = match.innings[selectedInnings];

  return (
    <div className="surface-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#18243b] bg-[#0f182a] px-5 py-3">
        <h2 className="text-sm font-semibold text-white">Full Scorecard</h2>
        <div className="inline-flex rounded-lg border border-[#1d2b44] bg-[#0a101d] p-0.5">
          {([1, 2] as const).map((n) => {
            const s = match.innings[n];
            const active = selectedInnings === n;
            return (
              <button
                key={n}
                type="button"
                onClick={() => setSelectedInnings(n)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {s.battingTeam} {s.runs}/{s.wickets}
              </button>
            );
          })}
        </div>
      </div>

      {/* Batting Table */}
      <div className="p-4">
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Batting — {inn.battingTeam} ({inn.overs} ov)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#1a2740] text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-3 font-medium">Batter</th>
                <th className="py-2 px-2 text-right font-medium">R</th>
                <th className="py-2 px-2 text-right font-medium">B</th>
                <th className="py-2 px-2 text-right font-medium">4s</th>
                <th className="py-2 px-2 text-right font-medium">6s</th>
                <th className="py-2 pl-2 text-right font-medium">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#141f33]">
              {inn.batters.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    Innings has not started yet.
                  </td>
                </tr>
              ) : (
                inn.batters.map((b) => (
                  <tr key={b.name} className="hover:bg-[#111b2e]">
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-1.5">
                        <span className={`font-medium ${b.out ? 'text-slate-300' : 'text-white'}`}>
                          {b.name}
                        </span>
                        {b.isStriker && <CircleDot className="h-3 w-3 text-emerald-400" aria-label="On strike" />}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {b.out ? b.dismissal || 'out' : 'not out'}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-bold text-white tabular-nums">
                      {b.runs}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-300 tabular-nums">{b.balls}</td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-300 tabular-nums">{b.fours}</td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-300 tabular-nums">{b.sixes}</td>
                    <td className="py-2.5 pl-2 text-right font-mono text-slate-300 tabular-nums">
                      {b.strikeRate.toFixed(1)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#172338] bg-[#0a101d] px-3 py-2 text-xs text-slate-400">
          <span>
            Extras: <strong className="font-mono text-slate-200">{inn.extrasTotal}</strong> (wd{' '}
            {inn.extrasBreakdown.wides}, nb {inn.extrasBreakdown.noBalls}, b {inn.extrasBreakdown.byes}, lb{' '}
            {inn.extrasBreakdown.legByes})
          </span>
          <span>
            Total: <strong className="font-mono text-white">{inn.runs}/{inn.wickets}</strong> ({inn.overs} ov, RR{' '}
            {inn.runRate.toFixed(2)})
          </span>
        </div>
      </div>

      {/* Bowling Table */}
      <div className="border-t border-[#18243b] p-4">
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Bowling — {inn.bowlingTeam}
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[460px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#1a2740] text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-3 font-medium">Bowler</th>
                <th className="py-2 px-2 text-right font-medium">O</th>
                <th className="py-2 px-2 text-right font-medium">M</th>
                <th className="py-2 px-2 text-right font-medium">R</th>
                <th className="py-2 px-2 text-right font-medium">W</th>
                <th className="py-2 pl-2 text-right font-medium">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#141f33]">
              {inn.bowlers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    No bowling figures recorded yet.
                  </td>
                </tr>
              ) : (
                inn.bowlers.map((bw) => (
                  <tr key={bw.name} className="hover:bg-[#111b2e]">
                    <td className="py-2.5 pr-3 font-medium text-white">{bw.name}</td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-300 tabular-nums">{bw.overs}</td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-400 tabular-nums">{bw.maidens}</td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-300 tabular-nums">{bw.runs}</td>
                    <td className="py-2.5 px-2 text-right font-mono font-bold text-emerald-400 tabular-nums">
                      {bw.wickets}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-mono text-slate-300 tabular-nums">
                      {bw.economy.toFixed(2)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
