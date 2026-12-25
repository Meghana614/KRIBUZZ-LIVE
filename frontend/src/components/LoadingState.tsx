import { Loader2 } from 'lucide-react';

export function LoadingState({ label = 'Loading live match data...' }: { label?: string }) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-xl border border-[#1b2840] bg-[#0d1424] p-8 text-slate-300">
      <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
      <p className="text-sm font-medium text-slate-400">{label}</p>
    </div>
  );
}
