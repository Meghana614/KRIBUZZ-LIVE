import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { io as ioClient, type Socket } from 'socket.io-client';
import { setupTestContext, type TestContext } from './helpers.js';
import type { BallRow } from '../src/db/types.js';

function waitForConnect(socket: Socket): Promise<void> {
  if (socket.connected) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Socket connect timeout')), 8000);
    socket.once('connect', () => {
      clearTimeout(timer);
      resolve();
    });
    socket.once('connect_error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

describe('Real-Time WebSocket Delivery, 50-Client Load Test & Reconnection Replay', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await setupTestContext({ withSocket: true, oversLimit: 5, seed: 21 });
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('broadcasts a live delivery to 50 simultaneous fan clients under 1 second', async () => {
    const CLIENT_COUNT = 50;
    const clients: Socket[] = [];
    const receivedSeqs: number[][] = Array.from({ length: CLIENT_COUNT }, () => []);
    const receivedTimes: number[] = [];

    try {
      for (let i = 0; i < CLIENT_COUNT; i++) {
        const socket = ioClient(ctx.baseUrl!, {
          transports: ['websocket'],
          query: { matchId: 'demo' },
          forceNew: true,
        });
        clients.push(socket);
        socket.on('ball:new', (payload: { ball: BallRow }) => {
          if (!receivedSeqs[i].includes(payload.ball.seq)) {
            receivedSeqs[i].push(payload.ball.seq);
          }
          receivedTimes.push(Date.now());
        });
      }

      await Promise.all(clients.map(waitForConnect));

      const emitStart = Date.now();
      const allReceived = new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          const got = receivedSeqs.filter((arr) => arr.includes(1)).length;
          reject(new Error(`Only ${got}/${CLIENT_COUNT} clients received seq 1`));
        }, 5000);

        const check = setInterval(() => {
          if (receivedSeqs.every((arr) => arr.includes(1))) {
            clearInterval(check);
            clearTimeout(timer);
            resolve();
          }
        }, 20);
      });

      const ball = await ctx.simulator.step();
      expect(ball?.seq).toBe(1);

      await allReceived;
      const syncLatencyMs = Math.max(...receivedTimes) - emitStart;

      // All 50 clients received seq 1 with zero duplicates and under 1000ms
      expect(syncLatencyMs).toBeLessThan(1000);
      for (let i = 0; i < CLIENT_COUNT; i++) {
        expect(receivedSeqs[i]).toEqual([1]);
      }
    } finally {
      for (const c of clients) {
        c.removeAllListeners();
        c.disconnect();
      }
    }
  });

  it('replays all missed deliveries in strict order after reconnection without duplicates', async () => {
    const client = ioClient(ctx.baseUrl!, {
      transports: ['websocket'],
      query: { matchId: 'demo' },
      forceNew: true,
      reconnection: false,
    });

    const received = new Map<number, BallRow>();

    const recordBall = (ball: BallRow) => {
      received.set(ball.seq, ball);
    };

    try {
      await waitForConnect(client);
      client.on('ball:new', (payload: { ball: BallRow }) => recordBall(payload.ball));
      client.on('balls:replay', (payload: { balls: BallRow[] }) => {
        for (const b of payload.balls) recordBall(b);
      });

      // Deliver balls 1 and 2 while connected
      const b1Promise = new Promise<void>((resolve) => {
        client.on('ball:new', (p: { ball: BallRow }) => {
          if (p.ball.seq === 2) resolve();
        });
      });
      await ctx.simulator.step();
      await ctx.simulator.step();
      await b1Promise;
      expect(Array.from(received.keys()).sort((a, b) => a - b)).toEqual([1, 2]);

      // Simulate network drop
      const lastSeqBeforeDrop = Math.max(...received.keys());
      client.disconnect();

      // Deliver balls 3, 4, 5 while client is offline
      await ctx.simulator.step();
      await ctx.simulator.step();
      await ctx.simulator.step();

      // Reconnect and request replay since seq 2
      const replayOrder: number[] = [];
      const reconnected = ioClient(ctx.baseUrl!, {
        transports: ['websocket'],
        query: { matchId: 'demo', lastSeq: String(lastSeqBeforeDrop) },
        forceNew: true,
      });

      const replayDone = new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Replay timeout')), 5000);
        reconnected.on('balls:replay', (payload: { balls: BallRow[] }) => {
          for (const b of payload.balls) {
            replayOrder.push(b.seq);
            recordBall(b);
          }
          clearTimeout(timer);
          resolve();
        });
      });

      await waitForConnect(reconnected);
      await replayDone;

      expect(replayOrder).toEqual([3, 4, 5]);
      expect(Array.from(received.keys()).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5]);

      reconnected.removeAllListeners();
      reconnected.disconnect();
    } finally {
      client.removeAllListeners();
      client.disconnect();
    }
  });
});
