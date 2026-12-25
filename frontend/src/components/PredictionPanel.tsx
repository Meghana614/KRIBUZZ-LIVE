import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, CheckCircle2, Clock, Target } from 'lucide-react';
import { api, ApiClientError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useMatch } from '../context/MatchContext';
import { useToast } from '../context/ToastContext';
import type { Prediction, PredictionBucket } from '../types';
import { bucketLabel, formatShortTime } from '../lib/format';

const BUCKETS: Array<{ value: PredictionBucket; title: string; subtitle: string }> = [
  { value: '0-5', title: '0–5 Runs', subtitle: 'Tight over / Wicket threat' },
  { value: '6-10', title: '6–10 Runs', subtitle: 'Balanced scoring over' },
  { value: '11+', title: '11+ Runs', subtitle: 'Big boundary over' },
];

export function PredictionPanel({ compact = false }: { compact?: boolean }) {
  const { user } = useAuth();
  const { match, refreshLeaderboard } = useMatch();
  const { notify } = useToast();

  const [selectedBucket, setSelectedBucket] = useState<PredictionBucket>('6-10');
  const [myPredictions, setMyPredictions] = useState<Prediction[]>([]);
  const [totalPoints, setTotalPoints] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const loadMyPredictions = useCallback(async () => {
    if (!user) {
      setMyPredictions([]);
      setTotalPoints(0);
      return;
    }
    try {
      const res = await api.getMyPredictions('demo');
      setMyPredictions(res.predictions);
      setTotalPoints(res.totalPoints);
    } catch {
      // ignore transient error
    }
  }, [user]);

  useEffect(() => {
    void loadMyPredictions();
  }, [loadMyPredictions, match?.active.completedOvers, match?.current_innings]);

  if (!match) return null;

  const targetOver = match.active.nextPredictableOver;
  const innings = match.active.innings;
  const alreadyPredictedForTarget = myPredictions.find(
    (p) => p.innings === innings && p.over_no === targetOver,
  );
  const matchCompleted = match.status === 'completed';

  const handleSubmit = async (bucket: PredictionBucket) => {
    if (!user) {
      notify('Please sign in to submit an over prediction.', 'info');
      return;
    }
    setSubmitting(true);
    try {
      await api.submitPrediction({ matchId: 'demo', innings, overNo: targetOver, bucket });
      notify(`Prediction locked: ${bucketLabel(bucket)} for Innings ${innings}, Over ${targetOver}.`, 'success');
      await loadMyPredictions();
      await refreshLeaderboard();
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Unable to submit prediction.';
      notify(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="surface-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-emerald-400" />
              <h2 className="text-base font-semibold text-white">Predict Over Total</h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Innings {innings} • Predicting <strong className="text-white">Over {targetOver}</strong>{' '}
              (locks automatically when the first ball of Over {targetOver} is bowled).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {match.active.predictionLockedForCurrentOver && !matchCompleted && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300">
                <Lock className="h-3 w-3" />
                Over {match.active.currentOverNo} locked
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
              <Clock className="h-3 w-3" />
              Over {targetOver} open
            </span>
          </div>
        </div>

        {/* Scoring rubric */}
        <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-slate-300">
          <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
            Exact: +10 pts
          </span>
          <span className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-sky-300">
            Adjacent: +3 pts
          </span>
          <span className="rounded-md border border-slate-700 bg-slate-800/70 px-2 py-0.5 text-slate-400">
            Miss: 0 pts
          </span>
        </div>

        {!user ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1d2c46] bg-[#0a101d] p-4">
            <p className="text-xs text-slate-300">
              Sign in or create a free Fan account to lock predictions and climb the live leaderboard.
            </p>
            <div className="flex gap-2">
              <Link
                to="/login"
                className="rounded-lg border border-[#253552] bg-[#111b2e] px-3 py-1.5 text-xs font-semibold text-white hover:border-emerald-500/40"
              >
                Sign In
              </Link>
              <Link
                to="/signup"
                className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
              >
                Sign Up
              </Link>
            </div>
          </div>
        ) : matchCompleted ? (
          <div className="mt-5 rounded-xl border border-slate-700 bg-[#0a101d] p-4 text-xs text-slate-300">
            Predictions are paused while this demo match concludes. A new match cycle will open automatically.
          </div>
        ) : alreadyPredictedForTarget ? (
          <div className="mt-5 flex items-center gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-sm text-emerald-200">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
            <div>
              <p className="font-semibold">
                Locked in for Over {targetOver}: {bucketLabel(alreadyPredictedForTarget.bucket)}
              </p>
              <p className="text-xs text-emerald-300/80">
                Points will be awarded automatically once Over {targetOver} completes.
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              {BUCKETS.map((b) => {
                const selected = selectedBucket === b.value;
                return (
                  <button
                    key={b.value}
                    type="button"
                    onClick={() => setSelectedBucket(b.value)}
                    className={`rounded-xl border p-4 text-left transition-all focus-visible:outline-2 focus-visible:outline-emerald-400 ${
                      selected
                        ? 'border-emerald-400 bg-emerald-500/15 ring-1 ring-emerald-500/40'
                        : 'border-[#1d2b44] bg-[#0f172a] hover:border-slate-500'
                    }`}
                  >
                    <div className="font-mono text-lg font-bold text-white">{b.title}</div>
                    <div className="mt-1 text-xs text-slate-400">{b.subtitle}</div>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmit(selectedBucket)}
              className="w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {submitting ? 'Submitting...' : `Submit Prediction (${bucketLabel(selectedBucket)})`}
            </button>
          </div>
        )}
      </div>

      {/* User history */}
      {!compact && user && (
        <div className="surface-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#18243b] bg-[#0f182a] px-5 py-3">
            <h3 className="text-sm font-semibold text-white">Your Prediction History</h3>
            <span className="rounded-md bg-emerald-500/15 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300 tabular-nums">
              {totalPoints} pts total
            </span>
          </div>
          {myPredictions.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              You have not submitted any predictions yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#1a2740] text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-4 font-medium">Over</th>
                    <th className="py-2.5 px-4 font-medium">Prediction</th>
                    <th className="py-2.5 px-4 font-medium">Actual Runs</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 text-right font-medium">Points</th>
                    <th className="py-2.5 px-4 text-right font-medium">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#141f33]">
                  {myPredictions.map((p) => (
                    <tr key={p.id} className="hover:bg-[#111b2e]">
                      <td className="py-2.5 px-4 font-mono text-white">
                        Inn {p.innings} • Ov {p.over_no}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-200">{bucketLabel(p.bucket)}</td>
                      <td className="py-2.5 px-4 font-mono text-slate-300 tabular-nums">
                        {p.scored && p.actual_runs !== null ? `${p.actual_runs} runs` : '—'}
                      </td>
                      <td className="py-2.5 px-4">
                        {p.scored ? (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                              p.points === 10
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : p.points === 3
                                  ? 'bg-sky-500/20 text-sky-300'
                                  : 'bg-slate-700/60 text-slate-400'
                            }`}
                          >
                            {p.points === 10 ? 'Exact' : p.points === 3 ? 'Adjacent' : 'Missed'}
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-300">
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-emerald-400 tabular-nums">
                        {p.scored ? `+${p.points}` : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-500 tabular-nums">
                        {formatShortTime(p.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
