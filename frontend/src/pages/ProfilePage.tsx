import { useEffect, useState } from 'react';
import { UserCircle, Mail, Shield, Calendar, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { Prediction } from '../types';
import { bucketLabel, formatDate } from '../lib/format';

export function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [totalPoints, setTotalPoints] = useState(0);

  useEffect(() => {
    if (!user) return;
    void api
      .getMyPredictions('demo')
      .then((res) => {
        setPredictions(res.predictions);
        setTotalPoints(res.totalPoints);
      })
      .catch(() => {});
  }, [user]);

  if (!user) return null;

  const exactHits = predictions.filter((p) => p.scored && p.points === 10).length;
  const adjacentHits = predictions.filter((p) => p.scored && p.points === 3).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Profile</h1>
          <p className="mt-1 text-xs text-slate-400">Your Krikbuzz Live account details and prediction record.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/');
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="surface-card space-y-4 p-6 lg:col-span-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/35">
              <UserCircle className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">{user.name}</h2>
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                {user.role}
              </span>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-[#18243b] pt-4 text-xs">
            <div className="flex items-center gap-2.5 text-slate-300">
              <Mail className="h-4 w-4 text-slate-500" />
              <span>{user.email}</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-300">
              <Shield className="h-4 w-4 text-slate-500" />
              <span className="capitalize">Role: {user.role}</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-300">
              <Calendar className="h-4 w-4 text-slate-500" />
              <span>Joined {formatDate(user.created_at)}</span>
            </div>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-7">
          <div className="grid grid-cols-3 gap-3">
            <div className="surface-card p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Total Points</div>
              <div className="mt-1 font-mono text-2xl font-bold text-emerald-400 tabular-nums">{totalPoints}</div>
            </div>
            <div className="surface-card p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Exact Hits</div>
              <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">{exactHits}</div>
            </div>
            <div className="surface-card p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Adjacent Hits</div>
              <div className="mt-1 font-mono text-2xl font-bold text-sky-300 tabular-nums">{adjacentHits}</div>
            </div>
          </div>

          <div className="surface-card overflow-hidden">
            <div className="border-b border-[#18243b] bg-[#0f182a] px-5 py-3">
              <h3 className="text-sm font-semibold text-white">Recent Predictions</h3>
            </div>
            {predictions.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">No predictions recorded yet.</div>
            ) : (
              <div className="divide-y divide-[#141f33]">
                {predictions.slice(0, 8).map((p) => (
                  <div key={p.id} className="flex items-center justify-between px-5 py-3 text-xs">
                    <div>
                      <span className="font-mono font-semibold text-white">
                        Inn {p.innings} • Ov {p.over_no}
                      </span>
                      <span className="ml-2 text-slate-400">{bucketLabel(p.bucket)}</span>
                    </div>
                    <div className="font-mono font-semibold text-emerald-400 tabular-nums">
                      {p.scored ? `+${p.points} pts` : 'Pending'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
