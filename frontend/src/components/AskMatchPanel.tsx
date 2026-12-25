import { useState } from 'react';
import { Sparkles, Send, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import { api, ApiClientError } from '../lib/api';
import type { AskResponse } from '../types';

const SUGGESTED_QUESTIONS = [
  'What is the current score?',
  'Who is the highest scorer?',
  'How many wickets have fallen?',
  'What is the current run rate?',
  'How many overs are completed?',
  'Which bowler has taken the most wickets?',
];

interface HistoryItem {
  id: number;
  question: string;
  response?: AskResponse;
  error?: string;
}

export function AskMatchPanel() {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  const ask = async (q: string) => {
    const trimmed = q.trim();
    if (trimmed.length < 2 || loading) return;

    const id = Date.now();
    setLoading(true);
    setQuestion('');
    setHistory((prev) => [...prev, { id, question: trimmed }]);

    try {
      const response = await api.askMatch(trimmed, 'demo');
      setHistory((prev) => prev.map((item) => (item.id === id ? { ...item, response } : item)));
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.message : 'Unable to reach Ask the Match AI assistant.';
      setHistory((prev) => prev.map((item) => (item.id === id ? { ...item, error: message } : item)));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="surface-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-400" />
              <h2 className="text-base font-semibold text-white">Ask the Match AI</h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Every answer is grounded strictly in live PostgreSQL match statistics. Unsupported questions are refused.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Verified Data Only
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => void ask(q)}
              className="rounded-lg border border-[#20304c] bg-[#0f172a] px-3 py-1.5 text-xs text-slate-300 transition-colors hover:border-emerald-500/40 hover:text-white disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask(question);
          }}
          className="mt-4 flex gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={400}
            placeholder="Ask about score, run rate, batters, or bowlers..."
            aria-label="Ask a question about the live match"
            className="flex-1 rounded-xl border border-[#223250] bg-[#0a101d] px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={loading || question.trim().length < 2}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Ask
          </button>
        </form>
      </div>

      <div className="space-y-3">
        {history.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#243450] bg-[#0a101d] px-6 py-10 text-center text-xs text-slate-500">
            Select a quick question above or type your own to query verified match stats.
          </div>
        ) : (
          [...history].reverse().map((item) => (
            <div key={item.id} className="surface-card animate-slide-in space-y-2.5 p-4">
              <div className="text-xs font-semibold text-emerald-300">Q: {item.question}</div>
              {item.error ? (
                <div className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{item.error}</span>
                </div>
              ) : item.response ? (
                <div className="space-y-2">
                  <p className="text-sm leading-relaxed text-slate-100">{item.response.answer}</p>
                  <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                    <span
                      className={`rounded px-1.5 py-0.5 font-semibold uppercase ${
                        item.response.supported
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {item.response.supported ? 'Grounded Answer' : 'Unsupported Question'}
                    </span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 uppercase">
                      Engine: {item.response.source === 'groq' ? 'Groq AI' : 'Verified DB Engine'}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                  Fetching live statistics from PostgreSQL...
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
