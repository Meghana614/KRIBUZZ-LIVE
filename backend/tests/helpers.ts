import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { PGlite } from '@electric-sql/pglite';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';
import {
  closeDb,
  createPgTestAdapter,
  setDatabaseAdapter,
  type DatabaseAdapter,
  type DbClient,
  type QueryResult,
} from '../src/db/pool.js';
import { runMigrations } from '../src/db/migrate.js';
import { resetChatRateLimits } from '../src/middleware/rateLimit.js';
import {
  MatchSimulator,
  resetDefaultSimulatorInstance,
} from '../src/services/simulatorService.js';
import { closeSocketServer, initSocketServer } from '../src/services/socketService.js';

function createPgliteAdapter(): DatabaseAdapter {
  const pg = new PGlite();
  // Serialize transactions on a single in-process PGlite instance
  let txLock: Promise<void> = Promise.resolve();

  return {
    kind: 'pglite',
    async query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<QueryResult<T>> {
      const res = await pg.query<T>(text, params as unknown[] | undefined);
      return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
    },
    async exec(sql: string): Promise<void> {
      await pg.exec(sql);
    },
    async connect(): Promise<DbClient> {
      return {
        async query<T = Record<string, unknown>>(text: string, params?: unknown[]) {
          const res = await pg.query<T>(text, params as unknown[] | undefined);
          return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
        },
        release() {},
      };
    },
    async transaction<T>(fn: (client: DbClient) => Promise<T>): Promise<T> {
      const prev = txLock;
      let release!: () => void;
      txLock = new Promise<void>((resolve) => {
        release = resolve;
      });
      await prev;
      try {
        await pg.exec('BEGIN');
        const client: DbClient = {
          async query<R = Record<string, unknown>>(text: string, params?: unknown[]) {
            const res = await pg.query<R>(text, params as unknown[] | undefined);
            return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
          },
          release() {},
        };
        const result = await fn(client);
        await pg.exec('COMMIT');
        return result;
      } catch (err) {
        await pg.exec('ROLLBACK');
        throw err;
      } finally {
        release();
      }
    },
    async close(): Promise<void> {
      await pg.close();
    },
  };
}

export interface TestContext {
  db: DatabaseAdapter;
  app: ReturnType<typeof createApp>;
  httpServer?: http.Server;
  baseUrl?: string;
  simulator: MatchSimulator;
  createAdmin: (email?: string, password?: string) => Promise<{ id: string; email: string; password: string }>;
  cleanup: () => Promise<void>;
}

export async function setupTestContext(options: { withSocket?: boolean; oversLimit?: number; seed?: number } = {}): Promise<TestContext> {
  process.env.NODE_ENV = 'test';
  delete process.env.GROQ_API_KEY;
  resetChatRateLimits();

  const db = process.env.TEST_DATABASE_URL
    ? await createPgTestAdapter(process.env.TEST_DATABASE_URL)
    : createPgliteAdapter();

  setDatabaseAdapter(db);
  await runMigrations(db);

  // Clean slate when running against a persistent TEST_DATABASE_URL
  if (process.env.TEST_DATABASE_URL) {
    await db.exec('TRUNCATE TABLE chat, predictions, balls, users RESTART IDENTITY CASCADE');
  }

  if (options.oversLimit) {
    await db.query('UPDATE matches SET overs_limit = $1 WHERE id = $2', [options.oversLimit, 'demo']);
  }

  const simulator = new MatchSimulator({
    matchId: 'demo',
    intervalMs: 200,
    seed: options.seed ?? 42,
    autoRestartOnComplete: false,
  });
  resetDefaultSimulatorInstance(simulator);

  const app = createApp();
  let httpServer: http.Server | undefined;
  let baseUrl: string | undefined;

  if (options.withSocket) {
    httpServer = http.createServer(app);
    initSocketServer(httpServer);
    await new Promise<void>((resolve) => httpServer!.listen(0, '127.0.0.1', resolve));
    const addr = httpServer.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  }

  const createAdmin = async (email = 'admin@krikbuzz.test', password = 'AdminStrongPassword123!') => {
    const hash = await bcrypt.hash(password, 6);
    const res = await db.query<{ id: string }>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'admin')
       RETURNING id`,
      ['Test Admin', email, hash],
    );
    return { id: res.rows[0].id, email, password };
  };

  const cleanup = async () => {
    await simulator.stop();
    if (options.withSocket) {
      await closeSocketServer();
    }
    if (httpServer) {
      await new Promise<void>((resolve) => httpServer!.close(() => resolve()));
    }
    resetDefaultSimulatorInstance(null);
    await closeDb();
  };

  return { db, app, httpServer, baseUrl, simulator, createAdmin, cleanup };
}
