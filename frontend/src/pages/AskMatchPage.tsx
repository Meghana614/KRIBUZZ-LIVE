import { useMatch } from '../context/MatchContext';
import { ScoreboardHero } from '../components/ScoreboardHero';
import { AskMatchPanel } from '../components/AskMatchPanel';

export function AskMatchPage() {
  const { match } = useMatch();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Ask the Match AI</h1>
        <p className="mt-1 text-xs text-slate-400">
          Ask natural-language questions about the live match. Answers are derived strictly from stored PostgreSQL data.
        </p>
      </div>

      {match && <ScoreboardHero match={match} />}

      <AskMatchPanel />
    </div>
  );
}
