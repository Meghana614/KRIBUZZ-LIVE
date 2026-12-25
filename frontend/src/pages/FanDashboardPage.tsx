import { Link } from 'react-router-dom';
import { ArrowRight, Radio, Target, Trophy, MessageSquare, Sparkles, AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMatch } from '../context/MatchContext';
import { ScoreboardHero } from '../components/ScoreboardHero';
import { OverBallsStrip } from '../components/OverBallsStrip';
import { BallFeed } from '../components/BallFeed';
import { PredictionPanel } from '../components/PredictionPanel';
import { LeaderboardTable } from '../components/LeaderboardTable';
import { LoadingState } from '../components/LoadingState';

export function FanDashboardPage() {
  const { user } = useAuth();
  const { match, balls, leaderboard, loading, error, refreshMatch } = useMatch();

  if (loading && !match) {
    return <LoadingState label="Loading live match dashboard..." />;
  }

  if (error && !match) {
    return (
      <div className="surface-card flex flex-col items-center gap-3 p-8 text-center">
        <AlertTriangle className="h-6 w-6 text-amber-400" />
        <h2 className="text-base font-semibold text-white">Unable to connect to backend</h2>
        <p className="max-w-md text-xs text-slate-400">{error}</p>
        <button
          type="button"
          onClick={() => void refreshMatch()}
          className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  if (!match) return null;

  const myEntry = leaderboard.find((l) => user && l.user_id === user.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {user ? `Welcome back, ${user.name}` : 'Fan Dashboard'}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Live overview of India vs Australia, your predictions, and real-time community rankings.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to="/match/demo"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
          >
            <Radio className="h-3.5 w-3.5" />
            Live Match Centre
          </Link>
          <Link
            to="/ask"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#243450] bg-[#0f172a] px-3.5 py-2 text-xs font-semibold text-white hover:border-emerald-500/40"
          >
            <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
            Ask AI
          </Link>
        </div>
      </div>

      {/* Quick stat tiles */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="surface-card p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Live Deliveries</div>
          <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">{match.last_seq}</div>
        </div>
        <div className="surface-card p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Current Run Rate</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            {match.active.runRate.toFixed(2)}
          </div>
        </div>
        <div className="surface-card p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Your Points</div>
          <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
            {myEntry ? myEntry.total_points : 0}
          </div>
        </div>
        <div className="surface-card p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Leaderboard Rank</div>
          <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
            {myEntry ? `#${myEntry.rank}` : '—'}
          </div>
        </div>
      </div>

      <ScoreboardHero match={match} />
      <OverBallsStrip balls={balls} currentInnings={match.active.innings} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Latest Ball-by-Ball</h2>
            <Link
              to="/match/demo"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
            >
              Full commentary <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <BallFeed balls={balls} maxItems={6} />
        </div>

        <div className="space-y-6 lg:col-span-5">
          <PredictionPanel compact />

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                <Trophy className="h-4 w-4 text-emerald-400" />
                Top Predictors
              </h2>
              <Link
                to="/leaderboard"
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <LeaderboardTable entries={leaderboard.slice(0, 5)} currentUserId={user?.id} />
          </div>
        </div>
      </div>

      {/* Quick access row */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Link
          to="/predictions"
          className="surface-card flex items-center justify-between p-4 transition-colors hover:border-emerald-500/40"
        >
          <div className="flex items-center gap-3">
            <Target className="h-5 w-5 text-emerald-400" />
            <div>
              <p className="text-xs font-semibold text-white">Over Predictions</p>
              <p className="text-[11px] text-slate-400">Predict & track history</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-500" />
        </Link>
        <Link
          to="/chat"
          className="surface-card flex items-center justify-between p-4 transition-colors hover:border-emerald-500/40"
        >
          <div className="flex items-center gap-3">
            <MessageSquare className="h-5 w-5 text-emerald-400" />
            <div>
              <p className="text-xs font-semibold text-white">Fan Chat</p>
              <p className="text-[11px] text-slate-400">AI-moderated live room</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-500" />
        </Link>
        <Link
          to="/ask"
          className="surface-card flex items-center justify-between p-4 transition-colors hover:border-emerald-500/40"
        >
          <div className="flex items-center gap-3">
            <Sparkles className="h-5 w-5 text-emerald-400" />
            <div>
              <p className="text-xs font-semibold text-white">Ask the Match</p>
              <p className="text-[11px] text-slate-400">Grounded AI match stats</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-500" />
        </Link>
      </div>
    </div>
  );
}
