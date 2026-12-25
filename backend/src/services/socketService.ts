import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import { env } from '../config/env.js';
import type { BallRow, MatchDetail } from '../db/types.js';
import { logger } from '../utils/logger.js';
import { getBallsSince, getMatchDetail } from './matchService.js';
import type { LeaderboardEntry } from './predictionService.js';
import type { PublicChatMessage } from './chatService.js';

let io: Server | null = null;

export function getIo(): Server | null {
  return io;
}

export function getConnectedClientCount(): number {
  return io ? io.engine.clientsCount : 0;
}

export function initSocketServer(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || env.CLIENT_ORIGINS.includes('*') || env.CLIENT_ORIGINS.includes(origin)) {
          callback(null, true);
          return;
        }
        // Allow localhost origins in development/test
        if (env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} not allowed by Socket.IO CORS`));
      },
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingInterval: 15000,
    pingTimeout: 10000,
    maxHttpBufferSize: 1e6,
  });

  io.on('connection', (socket: Socket) => {
    logger.debug('Client connected', { socketId: socket.id, total: io?.engine.clientsCount ?? 0 });

    const joinMatch = async (payload: { matchId?: string; lastSeq?: number } | string) => {
      try {
        const matchId = typeof payload === 'string' ? payload : payload?.matchId || 'demo';
        const lastSeq = typeof payload === 'object' && typeof payload?.lastSeq === 'number' ? payload.lastSeq : 0;

        await socket.join(`match:${matchId}`);

        // Send current match snapshot immediately
        const detail = await getMatchDetail(matchId);
        socket.emit('match:state', detail);

        // Replay any missed deliveries strictly ordered by seq > lastSeq
        if (lastSeq > 0) {
          const missed = await getBallsSince(matchId, lastSeq, 1000);
          socket.emit('balls:replay', {
            matchId,
            since: lastSeq,
            balls: missed,
          });
        }
      } catch (err) {
        socket.emit('match:error', {
          message: err instanceof Error ? err.message : 'Unable to join match room.',
        });
      }
    };

    // Clients join demo match room automatically on connect (if matchId in auth/query)
    const queryMatchId = typeof socket.handshake.query.matchId === 'string' ? socket.handshake.query.matchId : 'demo';
    const queryLastSeqRaw = socket.handshake.query.lastSeq;
    const queryLastSeq = typeof queryLastSeqRaw === 'string' ? Number(queryLastSeqRaw) : 0;
    void socket.join(`match:${queryMatchId}`);

    if (Number.isFinite(queryLastSeq) && queryLastSeq > 0) {
      void getBallsSince(queryMatchId, queryLastSeq, 1000)
        .then((missed) => {
          socket.emit('balls:replay', { matchId: queryMatchId, since: queryLastSeq, balls: missed });
        })
        .catch(() => {
          // ignore if match not yet ready
        });
    }

    socket.on('match:join', (payload) => {
      void joinMatch(payload);
    });

    socket.on('balls:sync', async (payload: { matchId?: string; since?: number }) => {
      try {
        const matchId = payload?.matchId || 'demo';
        const since = typeof payload?.since === 'number' && payload.since >= 0 ? Math.floor(payload.since) : 0;
        const missed = await getBallsSince(matchId, since, 1000);
        socket.emit('balls:replay', { matchId, since, balls: missed });
      } catch (err) {
        socket.emit('match:error', {
          message: err instanceof Error ? err.message : 'Unable to sync missed deliveries.',
        });
      }
    });

    socket.on('disconnect', (reason) => {
      logger.debug('Client disconnected', { socketId: socket.id, reason, total: io?.engine.clientsCount ?? 0 });
    });
  });

  return io;
}

export function broadcastBall(matchId: string, ball: BallRow, matchState: MatchDetail): void {
  if (!io) return;
  io.to(`match:${matchId}`).emit('ball:new', { matchId, ball, seq: ball.seq });
  io.to(`match:${matchId}`).emit('match:state', matchState);
}

export function broadcastCommentaryUpdate(matchId: string, seq: number, commentary: string): void {
  if (!io) return;
  io.to(`match:${matchId}`).emit('ball:commentary', { matchId, seq, commentary });
}

export function broadcastLeaderboard(matchId: string, leaderboard: LeaderboardEntry[]): void {
  if (!io) return;
  io.to(`match:${matchId}`).emit('leaderboard:updated', { matchId, leaderboard });
}

export function broadcastChatMessage(matchId: string, message: PublicChatMessage): void {
  if (!io) return;
  io.to(`match:${matchId}`).emit('chat:message', message);
}

export function broadcastSimulatorStatus(status: { running: boolean; matchId: string; intervalMs: number; lastSeq: number; status: string }): void {
  if (!io) return;
  io.to(`match:${status.matchId}`).emit('simulator:status', status);
}

export function closeSocketServer(): Promise<void> {
  return new Promise((resolve) => {
    if (!io) {
      resolve();
      return;
    }
    io.close(() => {
      io = null;
      resolve();
    });
  });
}
