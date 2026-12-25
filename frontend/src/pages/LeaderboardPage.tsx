import { RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMatch } from '../context/MatchContext';
import { LeaderboardTable } from '../components/LeaderboardTable';

export function LeaderboardPage() {
  const { user } = useAuth();
  const { leaderboard, refreshLeaderboard } = useMatch();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Global Leaderboard</h1>
          <p className="mt-1 text-xs text-slate-400">
            Live prediction rankings across all fans. Exact hit: +10 pts • Adjacent hit: +3 pts • Miss: 0 pts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refreshLeaderboard()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#223250] bg-[#0f172a] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-500/40"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      <LeaderboardTable entries={leaderboard} currentUserId={user?.id} />
    </div>
  );
}
