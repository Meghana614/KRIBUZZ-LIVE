import { Flame, Trophy } from 'lucide-react';
import type { LeaderboardEntry } from '../types';
import { EmptyState } from './EmptyState';

function badgeClass(tone: 'emerald' | 'amber' | 'sky' | 'rose'): string {
  if (tone === 'amber') return 'bg-amber-500/20 text-amber-300 border-amber-500/35';
  if (tone === 'rose') return 'bg-rose-500/20 text-rose-300 border-rose-500/35';
  if (tone === 'sky') return 'bg-sky-500/20 text-sky-300 border-sky-500/35';
  return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35';
}

export function LeaderboardTable({
  entries,
  currentUserId,
}: {
  entries: LeaderboardEntry[];
  currentUserId?: string;
}) {
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={Trophy}
        title="No leaderboard entries yet"
        description="Submit a prediction before an upcoming over starts. Rankings update live once overs complete."
      />
    );
  }

  return (
    <div className="surface-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[540px] text-left text-xs">
          <thead>
            <tr className="border-b border-[#18243b] bg-[#0f182a] text-[11px] uppercase tracking-wider text-slate-400">
              <th className="py-3 px-4 font-medium">Rank</th>
              <th className="py-3 px-4 font-medium">Fan &amp; Badges</th>
              <th className="py-3 px-4 text-right font-medium">Streak</th>
              <th className="py-3 px-4 text-right font-medium">Exact</th>
              <th className="py-3 px-4 text-right font-medium">Adjacent</th>
              <th className="py-3 px-4 text-right font-medium">Scored</th>
              <th className="py-3 px-4 text-right font-medium">Hit Rate</th>
              <th className="py-3 px-4 text-right font-medium">Points</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#141f33]">
            {entries.map((entry) => {
              const isMe = currentUserId && entry.user_id === currentUserId;
              return (
                <tr
                  key={entry.user_id}
                  className={isMe ? 'bg-emerald-500/10' : 'transition-colors hover:bg-[#111b2e]'}
                >
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-md font-mono text-xs font-bold tabular-nums ${
                        entry.rank === 1
                          ? 'bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40'
                          : entry.rank === 2
                            ? 'bg-slate-300/20 text-slate-200 ring-1 ring-slate-300/30'
                            : entry.rank === 3
                              ? 'bg-orange-400/20 text-orange-300 ring-1 ring-orange-400/30'
                              : 'bg-slate-800/80 text-slate-400'
                      }`}
                    >
                      {entry.rank}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-white">{entry.name}</span>
                      {isMe && (
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                          You
                        </span>
                      )}
                      {entry.badges?.map((b) => (
                        <span
                          key={b.id}
                          className={`rounded-full border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${badgeClass(
                            b.tone,
                          )}`}
                        >
                          {b.label}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {entry.current_streak > 0 ? (
                      <span className="inline-flex items-center gap-0.5 text-amber-300">
                        <Flame className="h-3 w-3" />
                        {entry.current_streak}
                      </span>
                    ) : (
                      <span className="text-slate-600">0</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-emerald-300 tabular-nums">
                    {entry.exact_hits}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-sky-300 tabular-nums">
                    {entry.adjacent_hits}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-slate-400 tabular-nums">
                    {entry.scored_predictions}/{entry.total_predictions}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-slate-300 tabular-nums">
                    {entry.accuracy_pct.toFixed(0)}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-sm font-bold text-white tabular-nums">
                    {entry.total_points}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
