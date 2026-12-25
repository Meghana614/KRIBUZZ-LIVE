import type { Ball } from '../types';
import { ballBadgeClasses, ballBadgeLabel } from '../lib/format';

export function OverBallsStrip({ balls, currentInnings }: { balls: Ball[]; currentInnings: 1 | 2 }) {
  const inningsBalls = balls.filter((b) => b.innings === currentInnings);
  const lastOverNo = inningsBalls.length > 0 ? inningsBalls[inningsBalls.length - 1].over_no : 1;
  const currentOverBalls = inningsBalls.filter((b) => b.over_no === lastOverNo);
  const previousOverBalls = lastOverNo > 1 ? inningsBalls.filter((b) => b.over_no === lastOverNo - 1) : [];

  const overRuns = currentOverBalls.reduce((sum, b) => sum + b.runs + b.extras, 0);

  return (
    <div className="surface-card flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {inningsBalls.length === 0 ? 'Waiting for first ball' : `Over ${lastOverNo}`}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {currentOverBalls.length === 0 ? (
            <span className="text-xs text-slate-500">Deliveries will appear here automatically every ~3s.</span>
          ) : (
            currentOverBalls.map((b) => (
              <span
                key={b.seq}
                title={b.commentary}
                className={`inline-flex h-7 min-w-7 items-center justify-center rounded-md border px-1.5 font-mono text-[11px] font-semibold tabular-nums ${ballBadgeClasses(
                  b,
                )}`}
              >
                {ballBadgeLabel(b)}
              </span>
            ))
          )}
        </div>
        {currentOverBalls.length > 0 && (
          <span className="rounded-md bg-[#131e33] px-2 py-0.5 font-mono text-xs font-semibold text-slate-200 tabular-nums">
            {overRuns} run{overRuns === 1 ? '' : 's'}
          </span>
        )}
      </div>

      {previousOverBalls.length > 0 && (
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="text-[11px] uppercase tracking-wider text-slate-500">Prev Over ({lastOverNo - 1}):</span>
          <div className="flex items-center gap-1">
            {previousOverBalls.map((b) => (
              <span
                key={b.seq}
                className={`inline-flex h-6 min-w-6 items-center justify-center rounded border px-1 font-mono text-[10px] tabular-nums opacity-80 ${ballBadgeClasses(
                  b,
                )}`}
              >
                {ballBadgeLabel(b)}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
