import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { createMatchSocket } from '../lib/socket';
import type { Ball, ChatMessage, LeaderboardEntry, MatchDetail } from '../types';

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

interface MatchContextValue {
  match: MatchDetail | null;
  balls: Ball[];
  leaderboard: LeaderboardEntry[];
  chatMessages: ChatMessage[];
  connectionState: ConnectionState;
  lastSeq: number;
  loading: boolean;
  error: string | null;
  refreshMatch: () => Promise<void>;
  refreshLeaderboard: () => Promise<void>;
  refreshChat: () => Promise<void>;
  appendChatMessage: (msg: ChatMessage) => void;
}

const MatchContext = createContext<MatchContextValue | null>(null);

function mergeAndDeduplicateBalls(existing: Ball[], incoming: Ball[]): Ball[] {
  const bySeq = new Map<number, Ball>();
  for (const b of existing) bySeq.set(b.seq, b);
  for (const b of incoming) bySeq.set(b.seq, b);
  return Array.from(bySeq.values()).sort((a, b) => a.seq - b.seq);
}

export function MatchProvider({ children }: { children: React.ReactNode }) {
  const [match, setMatch] = useState<MatchDetail | null>(null);
  const [balls, setBalls] = useState<Ball[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const lastSeqRef = useRef<number>(0);

  const refreshMatch = useCallback(async () => {
    try {
      const [matchRes, ballsRes] = await Promise.all([api.getMatch('demo'), api.getBallsSince('demo', 0)]);
      setMatch(matchRes.match);
      setBalls((prev) => {
        // If match was reset (server has fewer balls than client), replace completely
        if (ballsRes.balls.length === 0 || matchRes.match.last_seq < lastSeqRef.current) {
          lastSeqRef.current = matchRes.match.last_seq;
          return ballsRes.balls;
        }
        const merged = mergeAndDeduplicateBalls(prev, ballsRes.balls);
        lastSeqRef.current = merged.length > 0 ? merged[merged.length - 1].seq : 0;
        return merged;
      });
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load live match data.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    try {
      const res = await api.getLeaderboard('demo');
      setLeaderboard(res.leaderboard);
    } catch {
      // non-fatal background refresh
    }
  }, []);

  const refreshChat = useCallback(async () => {
    try {
      const res = await api.getChat('demo');
      setChatMessages(res.messages);
    } catch {
      // non-fatal background refresh
    }
  }, []);

  const appendChatMessage = useCallback((msg: ChatMessage) => {
    setChatMessages((prev) => {
      if (prev.some((m) => m.id === msg.id)) return prev;
      return [...prev, msg].slice(-200);
    });
  }, []);

  useEffect(() => {
    void refreshMatch();
    void refreshLeaderboard();
    void refreshChat();

    const socket = createMatchSocket('demo');

    socket.on('connect', () => {
      setConnectionState('connected');
      socket.emit('match:join', { matchId: 'demo', lastSeq: lastSeqRef.current });
      if (lastSeqRef.current > 0) {
        socket.emit('balls:sync', { matchId: 'demo', since: lastSeqRef.current });
      }
    });

    socket.io.on('reconnect_attempt', () => {
      setConnectionState('reconnecting');
    });

    socket.on('disconnect', () => {
      setConnectionState('disconnected');
    });

    socket.on('connect_error', () => {
      setConnectionState('reconnecting');
    });

    socket.on('match:state', (detail: MatchDetail) => {
      setMatch(detail);
      setError(null);
      setLoading(false);
      // Detect match reset
      if (detail.last_seq < lastSeqRef.current) {
        lastSeqRef.current = detail.last_seq;
        setBalls(detail.recentBalls ? [...detail.recentBalls].sort((a, b) => a.seq - b.seq) : []);
      }
    });

    socket.on('ball:new', (payload: { ball: Ball }) => {
      if (!payload?.ball) return;
      setBalls((prev) => {
        if (prev.some((b) => b.seq === payload.ball.seq)) return prev;
        const merged = mergeAndDeduplicateBalls(prev, [payload.ball]);
        lastSeqRef.current = merged[merged.length - 1].seq;
        return merged;
      });
    });

    socket.on('balls:replay', (payload: { balls: Ball[] }) => {
      if (!Array.isArray(payload?.balls) || payload.balls.length === 0) return;
      setBalls((prev) => {
        const merged = mergeAndDeduplicateBalls(prev, payload.balls);
        lastSeqRef.current = merged[merged.length - 1].seq;
        return merged;
      });
    });

    socket.on('ball:commentary', (payload: { seq: number; commentary: string }) => {
      setBalls((prev) =>
        prev.map((b) => (b.seq === payload.seq ? { ...b, commentary: payload.commentary } : b)),
      );
      setMatch((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          recentBalls: prev.recentBalls.map((b) =>
            b.seq === payload.seq ? { ...b, commentary: payload.commentary } : b,
          ),
        };
      });
    });

    socket.on('leaderboard:updated', (payload: { leaderboard: LeaderboardEntry[] }) => {
      if (Array.isArray(payload?.leaderboard)) {
        setLeaderboard(payload.leaderboard);
      }
    });

    socket.on('chat:message', (msg: ChatMessage) => {
      if (msg && msg.id) {
        appendChatMessage(msg);
      }
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [appendChatMessage, refreshChat, refreshLeaderboard, refreshMatch]);

  const lastSeq = balls.length > 0 ? balls[balls.length - 1].seq : match?.last_seq ?? 0;

  return (
    <MatchContext.Provider
      value={{
        match,
        balls,
        leaderboard,
        chatMessages,
        connectionState,
        lastSeq,
        loading,
        error,
        refreshMatch,
        refreshLeaderboard,
        refreshChat,
        appendChatMessage,
      }}
    >
      {children}
    </MatchContext.Provider>
  );
}

export function useMatch() {
  const ctx = useContext(MatchContext);
  if (!ctx) throw new Error('useMatch must be used within MatchProvider');
  return ctx;
}
