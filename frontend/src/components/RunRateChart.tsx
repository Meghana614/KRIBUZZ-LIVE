import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
} from 'recharts';
import type { MatchDetail } from '../types';

export function RunRateChart({ match }: { match: MatchDetail }) {
  const inn1 = match.innings[1];
  const inn2 = match.innings[2];

  const manhattanData = match.innings[match.current_innings].overSummaries.map((o) => ({
    over: `O${o.overNo}`,
    runs: o.runs,
    wickets: o.wickets,
  }));

  const maxOvers = Math.max(inn1.overSummaries.length, inn2.overSummaries.length);
  const wormData: Array<{ over: string; inn1?: number; inn2?: number }> = [];
  let c1 = 0;
  let c2 = 0;
  for (let i = 1; i <= maxOvers; i++) {
    const o1 = inn1.overSummaries.find((o) => o.overNo === i);
    const o2 = inn2.overSummaries.find((o) => o.overNo === i);
    const point: { over: string; inn1?: number; inn2?: number } = { over: `O${i}` };
    if (o1) {
      c1 += o1.runs;
      point.inn1 = c1;
    }
    if (o2) {
      c2 += o2.runs;
      point.inn2 = c2;
    }
    wormData.push(point);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="surface-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">Runs per Over (Manhattan)</h3>
            <p className="text-xs text-slate-400">
              Innings {match.current_innings} • {match.active.battingTeam}
            </p>
          </div>
        </div>
        {manhattanData.length === 0 ? (
          <div className="flex h-52 items-center justify-center text-xs text-slate-500">
            Chart populates as overs are bowled.
          </div>
        ) : (
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={manhattanData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#18243b" vertical={false} />
                <XAxis dataKey="over" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    background: '#0d1424',
                    border: '1px solid #243450',
                    borderRadius: '0.5rem',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Bar dataKey="runs" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="surface-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">Cumulative Score Progression</h3>
            <p className="text-xs text-slate-400">
              {inn1.battingTeam} vs {inn2.battingTeam}
            </p>
          </div>
        </div>
        {wormData.length === 0 ? (
          <div className="flex h-52 items-center justify-center text-xs text-slate-500">
            Progression line updates after each over.
          </div>
        ) : (
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={wormData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#18243b" />
                <XAxis dataKey="over" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    background: '#0d1424',
                    border: '1px solid #243450',
                    borderRadius: '0.5rem',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="inn1"
                  name={inn1.battingTeam}
                  stroke="#38bdf8"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="inn2"
                  name={inn2.battingTeam}
                  stroke="#10b981"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
