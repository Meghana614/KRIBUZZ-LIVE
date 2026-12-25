import { MessageSquareText } from 'lucide-react';
import type { Ball } from '../types';
import { ballBadgeClasses, ballBadgeLabel, formatTime } from '../lib/format';
import { EmptyState } from './EmptyState';

export function BallFeed({ balls, maxItems = 40 }: { balls: Ball[]; maxItems?: number }) {
  const ordered = [...balls].sort((a, b) => b.seq - a.seq).slice(0, maxItems);

  if (ordered.length === 0) {
    return (
      <EmptyState
        icon={MessageSquareText}
        title="No deliveries recorded yet"
        description="Once the match simulator generates a ball, live commentary and scores will stream here automatically."
      />
    );
  }

  return (
    <div className="divide-y divide-[#172338] overflow-hidden rounded-xl border border-[#1b2840] bg-[#0d1424]">
      {ordered.map((ball) => (
        <article
          key={ball.seq}
          className="animate-slide-in flex items-start gap-3.5 px-4 py-3.5 transition-colors hover:bg-[#111b2e]"
        >
          <div className="flex flex-col items-center gap-1 pt-0.5">
            <span
              className={`inline-flex h-8 min-w-9 items-center justify-center rounded-lg border px-1.5 font-mono text-xs font-semibold tabular-nums ${ballBadgeClasses(
                ball,
              )}`}
            >
              {ballBadgeLabel(ball)}
            </span>
            <span className="font-mono text-[10px] text-slate-500 tabular-nums">
              {ball.over_no - 1}.{ball.ball_no}
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5 font-medium text-slate-300">
                <span className="text-white">{ball.bowler}</span>
                <span className="text-slate-500">to</span>
                <span className="text-white">{ball.batter}</span>
                <span className="rounded bg-[#162238] px-1.5 py-0.5 text-[10px] text-slate-400">
                  Inn {ball.innings}
                </span>
              </div>
              <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                #{ball.seq} • {formatTime(ball.created_at)}
              </span>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-slate-200">{ball.commentary}</p>
          </div>
        </article>
      ))}
    </div>
  );
}
