import { Sparkles } from 'lucide-react';
import type { MatchDetail } from '../types';
import { ballBadgeClasses } from '../lib/format';

export function OverSummariesPanel({ match }: { match: MatchDetail }) {
  const inn = match.innings[match.current_innings];
  const overs = [...inn.overSummaries].reverse().slice(0, 8);

  return (
    <div className="surface-card overflow-hidden">
      <div className="flex items-center justify-between border-b border-[#18243b] bg-[#0f182a] px-5 py-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-white">AI Over Summaries</h3>
        </div>
        <span className="text-[11px] text-slate-400">
          Innings {match.current_innings} • {inn.battingTeam}
        </span>
      </div>

      {overs.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-500">
          Over-by-over narrative summaries appear automatically as deliveries are bowled.
        </div>
      ) : (
        <div className="divide-y divide-[#172338]">
          {overs.map((ov) => (
            <div key={`${ov.innings}-${ov.overNo}`} className="space-y-2 px-5 py-3.5 hover:bg-[#111b2e]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[#162238] px-2 py-0.5 font-mono text-xs font-bold text-white">
                    Over {ov.overNo}
                  </span>
                  <span className="text-xs text-slate-400">{ov.bowler}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                      ov.runs >= 11
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : ov.runs <= 5
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-sky-500/15 text-sky-300'
                    }`}
                  >
                    {ov.runs} runs{ov.wickets > 0 ? ` • ${ov.wickets} wkt` : ''}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {ov.balls.map((b) => (
                    <span
                      key={b.seq}
                      className={`inline-flex h-5 min-w-5 items-center justify-center rounded border px-1 font-mono text-[9px] tabular-nums ${ballBadgeClasses({
                        wicket: b.wicket,
                        runs: b.runs,
                        extra_type: b.extraType,
                      })}`}
                    >
                      {b.label}
                    </span>
                  ))}
                </div>
              </div>
              <p className="text-xs leading-relaxed text-slate-300">{ov.summary}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
