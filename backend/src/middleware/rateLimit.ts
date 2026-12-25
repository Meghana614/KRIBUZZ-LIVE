import rateLimit from 'express-rate-limit';

export const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: 'Too many requests. Please slow down.', code: 'RATE_LIMITED' },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: 'Too many authentication attempts. Try again later.', code: 'RATE_LIMITED' },
});

export const askLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => process.env.NODE_ENV === 'test' && req.headers['x-test-rate-limit'] !== 'true',
  keyGenerator: (req) => req.user?.id || req.ip || 'anonymous',
  message: { error: 'Too many AI questions. Please wait a minute before asking again.', code: 'RATE_LIMITED' },
});

// Per-user sliding-window chat rate limiter: max 5 messages per 10 seconds.
// Also enforced inside chatService for multi-path consistency & easy testing.
const CHAT_WINDOW_MS = 10_000;
const CHAT_MAX_MESSAGES = 5;
const userChatTimestamps = new Map<string, number[]>();

export function checkChatRateLimit(userId: string, now = Date.now()): { allowed: boolean; retryAfterMs: number } {
  const cutoff = now - CHAT_WINDOW_MS;
  const timestamps = (userChatTimestamps.get(userId) ?? []).filter((t) => t > cutoff);

  if (timestamps.length >= CHAT_MAX_MESSAGES) {
    const oldestInWindow = timestamps[0];
    const retryAfterMs = Math.max(250, CHAT_WINDOW_MS - (now - oldestInWindow));
    userChatTimestamps.set(userId, timestamps);
    return { allowed: false, retryAfterMs };
  }

  timestamps.push(now);
  userChatTimestamps.set(userId, timestamps);
  return { allowed: true, retryAfterMs: 0 };
}

export function resetChatRateLimits(): void {
  userChatTimestamps.clear();
}
