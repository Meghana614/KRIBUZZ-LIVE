import pg from 'pg';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

const { Pool } = pg;

export interface QueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number | null;
}

export interface DbClient {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<QueryResult<T>>;
  release(): void;
}

export interface DatabaseAdapter {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<QueryResult<T>>;
  exec(sql: string): Promise<void>;
  connect(): Promise<DbClient>;
  transaction<T>(fn: (client: DbClient) => Promise<T>): Promise<T>;
  close(): Promise<void>;
  kind: 'pg' | 'pglite';
}

function createPgAdapter(connectionString: string): DatabaseAdapter {
  const isRemoteSsl =
    connectionString.includes('neon.tech') ||
    connectionString.includes('supabase.co') ||
    connectionString.includes('supabase.com') ||
    connectionString.includes('sslmode=require') ||
    env.NODE_ENV === 'production';

  const pool = new Pool({
    connectionString,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    ssl: isRemoteSsl ? { rejectUnauthorized: false } : undefined,
  });

  pool.on('error', (err) => {
    logger.error('Unexpected PostgreSQL pool error', { error: err.message });
  });

  return {
    kind: 'pg',
    async query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<QueryResult<T>> {
      const res = await pool.query(text, params);
      return { rows: res.rows as T[], rowCount: res.rowCount };
    },
    async exec(sql: string): Promise<void> {
      await pool.query(sql);
    },
    async connect(): Promise<DbClient> {
      const client = await pool.connect();
      return {
        async query<T = Record<string, unknown>>(text: string, params?: unknown[]) {
          const res = await client.query(text, params);
          return { rows: res.rows as T[], rowCount: res.rowCount };
        },
        release() {
          client.release();
        },
      };
    },
    async transaction<T>(fn: (client: DbClient) => Promise<T>): Promise<T> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const wrapped: DbClient = {
          async query<R = Record<string, unknown>>(text: string, params?: unknown[]) {
            const res = await client.query(text, params);
            return { rows: res.rows as R[], rowCount: res.rowCount };
          },
          release() {
            // released in finally
          },
        };
        const result = await fn(wrapped);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
    async close(): Promise<void> {
      await pool.end();
    },
  };
}

let activeDb: DatabaseAdapter | null = null;

export function setDatabaseAdapter(adapter: DatabaseAdapter): void {
  activeDb = adapter;
}

export function getDb(): DatabaseAdapter {
  if (!activeDb) {
    if (!env.DATABASE_URL) {
      throw new Error(
        'DATABASE_URL is not configured. Set DATABASE_URL in .env to connect to PostgreSQL (Neon/Supabase/local).',
      );
    }
    activeDb = createPgAdapter(env.DATABASE_URL);
  }
  return activeDb;
}

export async function closeDb(): Promise<void> {
  if (activeDb) {
    await activeDb.close();
    activeDb = null;
  }
}

export async function createPgTestAdapter(connectionString: string): Promise<DatabaseAdapter> {
  return createPgAdapter(connectionString);
}

export async function checkDbHealth(): Promise<{ ok: boolean; kind: string; latencyMs: number; error?: string }> {
  const start = Date.now();
  try {
    const db = getDb();
    await db.query('SELECT 1 AS ok');
    return { ok: true, kind: db.kind, latencyMs: Date.now() - start };
  } catch (err) {
    return {
      ok: false,
      kind: activeDb?.kind ?? 'pg',
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : 'Database connection failed',
    };
  }
}
