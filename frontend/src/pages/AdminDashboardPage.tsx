import { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  Play,
  Square,
  RotateCcw,
  StepForward,
  Users,
  Database,
  Radio,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { api, ApiClientError } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { useMatch } from '../context/MatchContext';
import type { AdminStatus, AdminUser } from '../types';
import { formatDate } from '../lib/format';
import { LoadingState } from '../components/LoadingState';

export function AdminDashboardPage() {
  const { notify } = useToast();
  const { refreshMatch, refreshLeaderboard } = useMatch();

  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [intervalMs, setIntervalMs] = useState<number>(3000);

  const loadData = useCallback(async () => {
    try {
      const [statusRes, usersRes] = await Promise.all([api.getAdminStatus(), api.getAdminUsers()]);
      setStatus(statusRes);
      setIntervalMs(statusRes.simulator.intervalMs);
      setUsers(usersRes.users);
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to load admin status.', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadData();
    const timer = window.setInterval(() => {
      void loadData();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [loadData]);

  const runAction = async (action: 'start' | 'stop' | 'reset' | 'step') => {
    if (action === 'reset' && !window.confirm('Reset the demo match, clearing all balls and predictions?')) {
      return;
    }
    setBusyAction(action);
    try {
      await api.adminSimulate({
        action,
        ...(action === 'start' ? { intervalMs } : {}),
      });
      notify(`Simulator action "${action}" completed.`, 'success');
      await Promise.all([loadData(), refreshMatch(), refreshLeaderboard()]);
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : `Failed to ${action} simulator.`, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  if (loading && !status) {
    return <LoadingState label="Loading admin console..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Protected Admin Console
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">Match Operations</h1>
          <p className="mt-1 text-xs text-slate-400">
            Control the demo match simulator, inspect connected clients, monitor Groq AI status, and manage users.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#223250] bg-[#0f172a] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-500/40"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {status && (
        <>
          {/* Stat cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="surface-card p-4">
              <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-slate-400">
                <Radio className="h-3.5 w-3.5 text-emerald-400" />
                Live Clients
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                {status.realtime.connectedClients}
              </div>
            </div>
            <div className="surface-card p-4">
              <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-slate-400">
                <Database className="h-3.5 w-3.5 text-sky-400" />
                Balls Stored
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                {status.stats.totalBalls}
              </div>
            </div>
            <div className="surface-card p-4">
              <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-slate-400">
                <Users className="h-3.5 w-3.5 text-amber-400" />
                Registered Users
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                {status.stats.totalUsers}
              </div>
            </div>
            <div className="surface-card p-4">
              <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-slate-400">
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                Groq AI
              </div>
              <div className="mt-1 text-sm font-bold text-white">
                {status.ai.configured ? 'Configured' : 'Fallback Mode'}
              </div>
              <div className="truncate text-[10px] text-slate-500">{status.ai.model}</div>
            </div>
          </div>

          {/* Simulator Controls */}
          <div className="surface-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#18243b] pb-4">
              <div>
                <h2 className="text-base font-semibold text-white">Match Simulator Controls</h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  {status.matchSummary.teams} • {status.matchSummary.score} • Seq #{status.matchSummary.lastSeq}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold uppercase ${
                  status.simulator.running
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    status.simulator.running ? 'bg-emerald-400 animate-live-dot' : 'bg-amber-400'
                  }`}
                />
                {status.simulator.running ? 'Running' : 'Stopped'}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="interval" className="mb-1 block text-[11px] font-medium text-slate-400">
                  Interval (ms)
                </label>
                <input
                  id="interval"
                  type="number"
                  min={500}
                  max={30000}
                  step={500}
                  value={intervalMs}
                  onChange={(e) => setIntervalMs(Number(e.target.value))}
                  className="w-32 rounded-lg border border-[#223250] bg-[#080e1a] px-3 py-2 font-mono text-xs text-white outline-none focus:border-emerald-500"
                />
              </div>

              <button
                type="button"
                disabled={busyAction !== null || status.simulator.running}
                onClick={() => void runAction('start')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                Start Simulator
              </button>

              <button
                type="button"
                disabled={busyAction !== null || !status.simulator.running}
                onClick={() => void runAction('stop')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-50"
              >
                <Square className="h-3.5 w-3.5" />
                Stop Simulator
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void runAction('step')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#253654] bg-[#111b2e] px-4 py-2 text-xs font-semibold text-slate-200 hover:border-emerald-500/40 disabled:opacity-50"
              >
                <StepForward className="h-3.5 w-3.5" />
                Generate 1 Ball
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void runAction('reset')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Match
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-lg border border-[#18243b] bg-[#0a101d] p-3">
                <div className="text-slate-500">Predictions Submitted</div>
                <div className="mt-0.5 font-mono text-base font-bold text-white tabular-nums">
                  {status.stats.totalPredictions}
                </div>
              </div>
              <div className="rounded-lg border border-[#18243b] bg-[#0a101d] p-3">
                <div className="text-slate-500">Chat Messages</div>
                <div className="mt-0.5 font-mono text-base font-bold text-white tabular-nums">
                  {status.stats.totalChatMessages}
                </div>
              </div>
              <div className="rounded-lg border border-[#18243b] bg-[#0a101d] p-3">
                <div className="text-slate-500">Current Run Rate</div>
                <div className="mt-0.5 font-mono text-base font-bold text-emerald-400 tabular-nums">
                  {status.matchSummary.runRate.toFixed(2)}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Users Table */}
      <div className="surface-card overflow-hidden">
        <div className="border-b border-[#18243b] bg-[#0f182a] px-5 py-3">
          <h2 className="text-sm font-semibold text-white">Registered Users ({users.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#1a2740] text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4 font-medium">Name</th>
                <th className="py-2.5 px-4 font-medium">Email</th>
                <th className="py-2.5 px-4 font-medium">Role</th>
                <th className="py-2.5 px-4 text-right font-medium">Predictions</th>
                <th className="py-2.5 px-4 text-right font-medium">Points</th>
                <th className="py-2.5 px-4 text-right font-medium">Chat</th>
                <th className="py-2.5 px-4 text-right font-medium">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#141f33]">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-[#111b2e]">
                  <td className="py-2.5 px-4 font-medium text-white">{u.name}</td>
                  <td className="py-2.5 px-4 text-slate-400">{u.email}</td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        u.role === 'admin'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-slate-300 tabular-nums">
                    {u.predictions_count}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-bold text-emerald-400 tabular-nums">
                    {u.total_points}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-slate-400 tabular-nums">
                    {u.chat_count}
                  </td>
                  <td className="py-2.5 px-4 text-right text-slate-500">{formatDate(u.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
