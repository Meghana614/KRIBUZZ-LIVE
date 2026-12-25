/**
 * Zero-config local demo server backed by persistent PGlite (PostgreSQL WASM).
 * Uses the exact same Express app, Socket.IO hub, MatchSimulator, schema.sql,
 * and parameterized SQL queries as production.
 *
 * Production (`npm start`) ALWAYS uses standard `pg.Pool` with `DATABASE_URL`.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import bcrypt from 'bcryptjs';
import { env } from './config/env.js';
import { createApp } from './app.js';
import {
  closeDb,
  setDatabaseAdapter,
  type DatabaseAdapter,
  type DbClient,
  type QueryResult,
} from './db/pool.js';
import { runMigrations } from './db/migrate.js';
import { closeSocketServer, initSocketServer } from './services/socketService.js';
import { getMatchSimulator } from './services/simulatorService.js';
import { logger } from './utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function createPersistentPgliteAdapter(dataDir: string): DatabaseAdapter {
  fs.mkdirSync(dataDir, { recursive: true });
  const pg = new PGlite(dataDir);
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

async function seedLocalAdmin(db: DatabaseAdapter): Promise<{ email: string; password: string }> {
  const email = (process.env.ADMIN_EMAIL || 'admin@krikbuzz.live').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'Admin@12345';
  const existing = await db.query('SELECT id FROM users WHERE LOWER(email) = $1', [email]);
  if (existing.rows.length === 0) {
    const hash = await bcrypt.hash(password, 10);
    await db.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'admin')`,
      ['Match Admin', email, hash],
    );
  }
  return { email, password };
}

async function startLocalDemo(): Promise<void> {
  const dataDir = path.resolve(__dirname, '../.data/pglite');
  const db = createPersistentPgliteAdapter(dataDir);
  setDatabaseAdapter(db);
  await runMigrations(db);
  const admin = await seedLocalAdmin(db);

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  const simulator = getMatchSimulator({
    matchId: 'demo',
    intervalMs: env.SIMULATOR_INTERVAL_MS,
    seed: env.SIMULATOR_SEED,
    autoRestartOnComplete: true,
  });

  // Seed 4 initial deliveries if match is brand new so the scoreboard is immediately alive
  const ballCount = await db.query<{ cnt: string }>('SELECT COUNT(*)::int AS cnt FROM balls WHERE match_id = $1', [
    'demo',
  ]);
  if (Number(ballCount.rows[0]?.cnt ?? 0) === 0) {
    for (let i = 0; i < 4; i++) {
      await simulator.step();
    }
  }

  httpServer.listen(env.PORT, '0.0.0.0', () => {
    logger.info('KRIKBUZZ LIVE local PostgreSQL-WASM server running', {
      url: `http://localhost:${env.PORT}`,
      health: `http://localhost:${env.PORT}/api/health`,
      dbKind: 'pglite (persistent local PostgreSQL)',
      adminEmail: admin.email,
    });
    console.log('\n==================================================');
    console.log('  KRIKBUZZ LIVE Backend Ready!');
    console.log(`  API & Socket.IO : http://localhost:${env.PORT}`);
    console.log(`  Health Check    : http://localhost:${env.PORT}/api/health`);
    console.log(`  Local Admin     : ${admin.email} / ${admin.password}`);
    console.log('  Database        : Persistent PostgreSQL (PGlite)');
    console.log('==================================================\n');
  });

  await simulator.start(env.SIMULATOR_INTERVAL_MS);

  const shutdown = async (signal: string) => {
    logger.info('Shutting down local demo server', { signal });
    await simulator.stop();
    await closeSocketServer();
    httpServer.close(async () => {
      await closeDb();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

startLocalDemo().catch((err) => {
  logger.error('Failed to start local demo server', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
