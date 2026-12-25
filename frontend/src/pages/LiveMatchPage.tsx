import { useState } from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';
import { useMatch } from '../context/MatchContext';
import { ScoreboardHero } from '../components/ScoreboardHero';
import { OverBallsStrip } from '../components/OverBallsStrip';
import { BallFeed } from '../components/BallFeed';
import { BattingBowlingTables } from '../components/BattingBowlingTables';
import { RunRateChart } from '../components/RunRateChart';
import { WinProbabilityChart } from '../components/WinProbabilityChart';
import { PhaseAndPartnerships } from '../components/PhaseAndPartnerships';
import { OverSummariesPanel } from '../components/OverSummariesPanel';
import { ChatWidget } from '../components/ChatWidget';
import { LoadingState } from '../components/LoadingState';

type TabKey = 'commentary' | 'scorecard' | 'analytics' | 'chat';

export function LiveMatchPage() {
  const { match, balls, loading, error, refreshMatch } = useMatch();
  const [activeTab, setActiveTab] = useState<TabKey>('commentary');

  if (loading && !match) {
    return <LoadingState label="Syncing live match centre..." />;
  }

  if (error && !match) {
    return (
      <div className="surface-card flex flex-col items-center gap-3 p-8 text-center">
        <AlertTriangle className="h-6 w-6 text-amber-400" />
        <p className="text-sm font-semibold text-white">Match feed unavailable</p>
        <p className="text-xs text-slate-400">{error}</p>
        <button
          type="button"
          onClick={() => void refreshMatch()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Reconnect
        </button>
      </div>
    );
  }

  if (!match) return null;

  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: 'commentary', label: `Commentary (${balls.length})` },
    { key: 'scorecard', label: 'Scorecard' },
    { key: 'analytics', label: 'Charts & Analytics' },
    { key: 'chat', label: 'Fan Chat' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">Live Match Centre</h1>
          <p className="text-xs text-slate-400">
            Real-time ball-by-ball updates persisted to PostgreSQL and broadcast via Socket.IO.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refreshMatch()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#223250] bg-[#0f172a] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-500/40"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      <ScoreboardHero match={match} />
      <OverBallsStrip balls={balls} currentInnings={match.active.innings} />

      <div className="flex flex-wrap gap-1.5 border-b border-[#18243b] pb-2" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === tab.key
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-400 hover:bg-[#111b2e] hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'commentary' && (
        <div className="grid gap-6 xl:grid-cols-12">
          <div className="xl:col-span-8">
            <BallFeed balls={balls} maxItems={60} />
          </div>
          <div className="space-y-4 xl:col-span-4">
            <ChatWidget heightClass="h-[380px]" />
          </div>
        </div>
      )}

      {activeTab === 'scorecard' && (
        <div className="space-y-5">
          <BattingBowlingTables match={match} />
          <PhaseAndPartnerships match={match} />
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="space-y-5">
          <WinProbabilityChart match={match} />
          <RunRateChart match={match} />
          <PhaseAndPartnerships match={match} />
          <OverSummariesPanel match={match} />
        </div>
      )}

      {activeTab === 'chat' && <ChatWidget heightClass="h-[520px]" />}
    </div>
  );
}
