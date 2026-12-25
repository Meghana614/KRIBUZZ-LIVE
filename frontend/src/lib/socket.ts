import { io, type Socket } from 'socket.io-client';

const WS_BASE =
  (import.meta.env.VITE_WS_URL as string | undefined)?.replace(/\/+$/, '') ||
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ||
  undefined;

export function createMatchSocket(matchId = 'demo'): Socket {
  return io(WS_BASE || window.location.origin, {
    query: { matchId },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 600,
    reconnectionDelayMax: 4000,
    timeout: 10000,
  });
}
