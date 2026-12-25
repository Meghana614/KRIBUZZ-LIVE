import { getDb } from '../db/pool.js';
import type { ChatRow, UserRole } from '../db/types.js';
import { ApiError } from '../middleware/error.js';
import { checkChatRateLimit } from '../middleware/rateLimit.js';
import { sanitizeText } from '../utils/sanitize.js';
import { moderateChatMessage } from './aiService.js';

export interface PublicChatMessage {
  id: number;
  match_id: string;
  user_id: string;
  username: string;
  role: UserRole;
  message: string;
  created_at: string;
}

export async function postChatMessage(input: {
  matchId: string;
  userId: string;
  username: string;
  role: UserRole;
  rawMessage: string;
}): Promise<{ message: PublicChatMessage; moderationSource: 'groq' | 'fallback' }> {
  const cleaned = sanitizeText(input.rawMessage);

  if (!cleaned || cleaned.length === 0) {
    throw new ApiError(400, 'Message cannot be empty.', 'VALIDATION_ERROR');
  }

  if (cleaned.length > 300) {
    throw new ApiError(400, 'Message must be 300 characters or fewer.', 'VALIDATION_ERROR');
  }

  // Enforce max 5 messages per user within 10 seconds -> HTTP 429 on 6th message.
  const rate = checkChatRateLimit(input.userId);
  if (!rate.allowed) {
    throw new ApiError(
      429,
      `Rate limit exceeded: maximum 5 messages per 10 seconds. Try again in ${Math.ceil(rate.retryAfterMs / 1000)}s.`,
      'CHAT_RATE_LIMITED',
      { retryAfterMs: rate.retryAfterMs },
    );
  }

  // AI Moderation (Groq with safe deterministic fallback) -> HTTP 422 if blocked.
  const moderation = await moderateChatMessage(cleaned);
  if (!moderation.allowed) {
    throw new ApiError(
      422,
      moderation.reason || 'Your message was blocked by moderation guidelines. Please keep chat respectful!',
      'MESSAGE_MODERATED',
      { source: moderation.source },
    );
  }

  const db = getDb();
  const matchCheck = await db.query('SELECT id FROM matches WHERE id = $1', [input.matchId]);
  if (matchCheck.rows.length === 0) {
    throw new ApiError(404, `Match '${input.matchId}' not found.`, 'MATCH_NOT_FOUND');
  }

  const { rows } = await db.query<ChatRow>(
    `INSERT INTO chat (match_id, user_id, message, moderation_status)
     VALUES ($1, $2, $3, 'approved')
     RETURNING id, match_id, user_id, message, moderation_status, created_at`,
    [input.matchId, input.userId, cleaned],
  );

  const row = rows[0];
  return {
    message: {
      id: Number(row.id),
      match_id: row.match_id,
      user_id: row.user_id,
      username: input.username,
      role: input.role,
      message: row.message,
      created_at: new Date(row.created_at).toISOString(),
    },
    moderationSource: moderation.source,
  };
}

export async function getChatHistory(matchId = 'demo', limit = 100): Promise<PublicChatMessage[]> {
  const db = getDb();
  const safeLimit = Math.min(200, Math.max(1, Math.floor(limit)));

  const { rows } = await db.query<{
    id: string | number;
    match_id: string;
    user_id: string;
    user_name: string;
    user_role: UserRole;
    message: string;
    created_at: string | Date;
  }>(
    `SELECT
       c.id,
       c.match_id,
       c.user_id,
       u.name AS user_name,
       u.role AS user_role,
       c.message,
       c.created_at
     FROM chat c
     INNER JOIN users u ON u.id = c.user_id
     WHERE c.match_id = $1 AND c.moderation_status = 'approved'
     ORDER BY c.id DESC
     LIMIT $2`,
    [matchId, safeLimit],
  );

  // Return chronologically oldest -> newest for chat display
  return rows.reverse().map((r) => ({
    id: Number(r.id),
    match_id: r.match_id,
    user_id: r.user_id,
    username: r.user_name,
    role: r.user_role,
    message: r.message,
    created_at: new Date(r.created_at).toISOString(),
  }));
}
