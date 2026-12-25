import { useMatch } from '../context/MatchContext';
import { PredictionPanel } from '../components/PredictionPanel';
import { LoadingState } from '../components/LoadingState';

export function PredictionPage() {
  const { match, loading } = useMatch();

  if (loading && !match) {
    return <LoadingState label="Loading prediction market..." />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Over Predictions</h1>
        <p className="mt-1 text-xs text-slate-400">
          Predict total runs in the upcoming over before it starts. One entry per fan per over, scored automatically.
        </p>
      </div>

      <PredictionPanel />
    </div>
  );
}
