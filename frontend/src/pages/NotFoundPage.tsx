import { Link } from 'react-router-dom';
import { ArrowLeft, Radio } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#060a12] px-4 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/35">
        <Radio className="h-6 w-6" />
      </div>
      <div className="font-mono text-5xl font-bold text-white">404</div>
      <h1 className="mt-2 text-lg font-semibold text-slate-200">Page not found</h1>
      <p className="mt-1 max-w-sm text-xs text-slate-400">
        The route you requested doesn&apos;t exist in Krikbuzz Live. Head back to the live match centre.
      </p>
      <div className="mt-6 flex gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#243450] bg-[#0f172a] px-4 py-2 text-xs font-semibold text-white hover:border-emerald-500/40"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Home
        </Link>
        <Link
          to="/match/demo"
          className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
        >
          Live Match Centre
        </Link>
      </div>
    </div>
  );
}
