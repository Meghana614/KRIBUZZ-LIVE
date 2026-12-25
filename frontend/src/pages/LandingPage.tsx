import { Link } from 'react-router-dom';
import {
  Radio,
  Target,
  MessageSquare,
  Sparkles,
  Trophy,
  ShieldCheck,
  ArrowRight,
  Zap,
} from 'lucide-react';
import { useMatch } from '../context/MatchContext';
import { useAuth } from '../context/AuthContext';
import { teamCode } from '../lib/format';

const FEATURES = [
  {
    icon: Radio,
    title: 'Real-Time Ball-by-Ball Engine',
    description:
      'PostgreSQL-backed T20 match simulator streaming India vs Australia over Socket.IO with sequence ordering and missed-event replay.',
  },
  {
    icon: Target,
    title: 'Live Over Predictions',
    description:
      'Predict total runs for the upcoming over (0–5, 6–10, 11+). Predictions lock automatically when the over begins and score live.',
  },
  {
    icon: MessageSquare,
    title: 'AI-Moderated Fan Chat',
    description:
      'Real-time discussion protected by sliding-window rate limits (5 msgs / 10s) and Groq AI moderation with safe fallback checks.',
  },
  {
    icon: Sparkles,
    title: 'Ask the Match AI',
    description:
      'Query verified live scores, top scorers, wicket-takers, and run rates grounded strictly in PostgreSQL statistics.',
  },
  {
    icon: Trophy,
    title: 'Live Global Leaderboard',
    description:
      'Exact (+10), adjacent (+3), and missed (0) scoring synced instantaneously across every connected client.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-Based Admin Console',
    description:
      'Server-side JWT verification and RBAC protecting simulation controls, live monitoring, and user analytics.',
  },
];

export function LandingPage() {
  const { match } = useMatch();
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-[#060a12] text-slate-100">
      {/* Top Navbar */}
      <header className="border-b border-[#172236] bg-[#080d18]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 lg:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 ring-1 ring-emerald-500/40">
              <Radio className="h-4 w-4 text-emerald-400" />
            </div>
            <span className="text-sm font-extrabold tracking-tight text-white">
              KRIKBUZZ <span className="text-emerald-400">LIVE</span>
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              to="/match/demo"
              className="hidden rounded-lg px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:text-white sm:inline-flex"
            >
              Live Score
            </Link>
            <Link
              to="/leaderboard"
              className="hidden rounded-lg px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:text-white sm:inline-flex"
            >
              Leaderboard
            </Link>
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
              >
                Open Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg border border-[#223250] bg-[#0f172a] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-emerald-500/40"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  className="rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-14 lg:px-6 lg:pt-20">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <Zap className="h-3.5 w-3.5" />
              AI-Powered Live Cricket Match Centre
            </div>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
              Every delivery live.
              <br />
              <span className="text-emerald-400">Every insight grounded.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-400">
              Follow ball-by-ball India vs Australia action synchronized under one second across fans, compete with
              over-by-over predictions, discuss in AI-moderated chat, and query live match analytics directly from
              PostgreSQL.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/match/demo"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
              >
                <Radio className="h-4 w-4" />
                Enter Live Match Centre
              </Link>
              <Link
                to={user ? '/predictions' : '/signup'}
                className="inline-flex items-center gap-2 rounded-xl border border-[#243450] bg-[#0f172a] px-5 py-3 text-sm font-semibold text-white transition-colors hover:border-emerald-500/40"
              >
                {user ? 'Make a Prediction' : 'Join as a Fan'}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Live Score Preview Card */}
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-[#1f304d] bg-[#0b1322] shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#18243b] bg-[#0f182a] px-5 py-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-live-dot" />
                  {match ? match.status.toUpperCase() : 'LIVE DEMO MATCH'}
                </span>
                <span className="font-mono text-[11px] text-slate-400">ID: demo</span>
              </div>

              <div className="space-y-5 p-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {match ? `${match.team_a} vs ${match.team_b}` : 'India vs Australia'} • T20
                  </p>
                  {match ? (
                    <div className="mt-3 flex items-baseline justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-slate-300">
                          {teamCode(match.active.battingTeam)} • Innings {match.active.innings}
                        </div>
                        <div className="mt-0.5 font-mono text-4xl font-bold text-white tabular-nums">
                          {match.active.runs}/{match.active.wickets}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-lg font-semibold text-slate-200 tabular-nums">
                          {match.active.overs} ov
                        </div>
                        <div className="font-mono text-xs text-emerald-400 tabular-nums">
                          CRR {match.active.runRate.toFixed(2)}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 rounded-xl border border-[#1c2a42] bg-[#0f172a] p-4 text-xs text-slate-400">
                      Connect the backend server and PostgreSQL database to stream live match scores here.
                    </div>
                  )}
                </div>

                {match && match.recentBalls.length > 0 && (
                  <div className="rounded-xl border border-[#1a2740] bg-[#090f1b] p-3.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Latest Delivery #{match.recentBalls[0].seq}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-200">
                      {match.recentBalls[0].commentary}
                    </p>
                  </div>
                )}

                <Link
                  to="/match/demo"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 py-2.5 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20"
                >
                  View Full Scorecard & Commentary
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="border-t border-[#152033] bg-[#080d18] py-16">
        <div className="mx-auto max-w-7xl px-4 lg:px-6">
          <div className="max-w-xl">
            <h2 className="text-2xl font-bold tracking-tight text-white">
              Built like a production cricket platform
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              End-to-end full-stack architecture connecting React, Node/Express, Socket.IO, PostgreSQL, and Groq AI.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <div key={title} className="surface-card p-5 transition-colors hover:border-[#2a3f62]">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/25">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-semibold text-white">{title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-[#152033] py-6 text-center text-xs text-slate-500">
        KRIKBUZZ LIVE — AI Powered Live Cricket Match Centre • AccioJob India AI Open Submission
      </footer>
    </div>
  );
}
