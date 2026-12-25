import type {
  AdminStatus,
  AdminUser,
  AskResponse,
  Ball,
  ChatMessage,
  LeaderboardEntry,
  MatchDetail,
  Prediction,
  PredictionBucket,
  User,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || '';
const TOKEN_KEY = 'krikbuzz_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export class ApiClientError extends Error {
  status: number;
  code: string;
  constructor(status: number, message: string, code = 'API_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiClientError(0, 'Unable to reach the Krikbuzz Live backend server.', 'NETWORK_ERROR');
  }

  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok) {
    const errObj = payload && typeof payload === 'object' ? (payload as { error?: string; code?: string }) : {};
    throw new ApiClientError(res.status, errObj.error || `Request failed (${res.status})`, errObj.code);
  }

  return payload as T;
}

export const api = {
  health: () => request<{ status: string; database: { connected: boolean }; realtime: { connectedClients: number }; simulator: { running: boolean } }>('/api/health'),

  signup: (data: { name: string; email: string; password: string }) =>
    request<{ user: User; token: string }>('/api/auth/signup', { method: 'POST', body: JSON.stringify(data) }),

  login: (data: { email: string; password: string }) =>
    request<{ user: User; token: string }>('/api/auth/login', { method: 'POST', body: JSON.stringify(data) }),

  me: () => request<{ user: User }>('/api/auth/me'),

  getMatches: () => request<{ matches: MatchDetail[] }>('/api/matches'),

  getMatch: (id = 'demo') => request<{ match: MatchDetail }>(`/api/matches/${encodeURIComponent(id)}`),

  getBallsSince: (id = 'demo', since = 0) =>
    request<{ matchId: string; since: number; count: number; balls: Ball[] }>(
      `/api/matches/${encodeURIComponent(id)}/balls?since=${encodeURIComponent(since)}`,
    ),

  submitPrediction: (data: { matchId?: string; innings?: 1 | 2; overNo: number; bucket: PredictionBucket }) =>
    request<{ prediction: Prediction }>('/api/predictions', {
      method: 'POST',
      body: JSON.stringify({ matchId: 'demo', ...data }),
    }),

  getMyPredictions: (matchId = 'demo') =>
    request<{ predictions: Prediction[]; totalPoints: number }>(
      `/api/predictions/me?matchId=${encodeURIComponent(matchId)}`,
    ),

  getLeaderboard: (matchId = 'demo') =>
    request<{ matchId: string; leaderboard: LeaderboardEntry[] }>(
      `/api/leaderboard?matchId=${encodeURIComponent(matchId)}`,
    ),

  getChat: (matchId = 'demo') =>
    request<{ matchId: string; messages: ChatMessage[] }>(`/api/chat?matchId=${encodeURIComponent(matchId)}`),

  postChat: (message: string, matchId = 'demo') =>
    request<{ message: ChatMessage; moderation: { status: string; source: string } }>('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ matchId, message }),
    }),

  askMatch: (question: string, matchId = 'demo') =>
    request<AskResponse>('/api/ask', {
      method: 'POST',
      body: JSON.stringify({ matchId, question }),
    }),

  getAdminStatus: () => request<AdminStatus>('/api/admin/status'),

  getAdminUsers: () => request<{ users: AdminUser[] }>('/api/admin/users'),

  adminSimulate: (data: { action: 'start' | 'stop' | 'reset' | 'step'; intervalMs?: number; oversLimit?: number }) =>
    request<{ action: string; simulator: AdminStatus['simulator']; ball?: Ball }>('/api/admin/simulate', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
};
