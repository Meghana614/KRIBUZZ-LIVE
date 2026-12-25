import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getDb } from '../db/pool.js';
import type { UserRole } from '../db/types.js';
import { ApiError } from './error.js';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

interface JwtPayload {
  sub: string;
  role: UserRole;
  email: string;
  name: string;
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email, name: user.name },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] },
  );
}

export function verifyToken(token: string): JwtPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET);
  if (!decoded || typeof decoded === 'string' || !decoded.sub) {
    throw new ApiError(401, 'Invalid authentication token.', 'INVALID_TOKEN');
  }
  return decoded as unknown as JwtPayload;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new ApiError(401, 'Authentication required.', 'UNAUTHORIZED');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new ApiError(401, 'Authentication token missing.', 'UNAUTHORIZED');
    }

    let payload: JwtPayload;
    try {
      payload = verifyToken(token);
    } catch {
      throw new ApiError(401, 'Invalid or expired authentication token.', 'INVALID_TOKEN');
    }

    const db = getDb();
    const { rows } = await db.query<{ id: string; name: string; email: string; role: UserRole }>(
      'SELECT id, name, email, role FROM users WHERE id = $1',
      [payload.sub],
    );

    if (rows.length === 0) {
      throw new ApiError(401, 'User account no longer exists.', 'UNAUTHORIZED');
    }

    req.user = rows[0];
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new ApiError(401, 'Authentication required.', 'UNAUTHORIZED'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new ApiError(403, 'Insufficient permissions for this action.', 'FORBIDDEN'));
      return;
    }
    next();
  };
}
