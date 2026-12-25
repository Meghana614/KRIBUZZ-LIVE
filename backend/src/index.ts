import http from 'node:http';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { runMigrations } from './db/migrate.js';
import { seedDatabase } from './db/seed.js';
import { closeDb } from './db/pool.js';
import { closeSocketServer, initSocketServer } from './services/socketService.js';
import { getMatchSimulator } from './services/simulatorService.js';
import { logger } from './utils/logger.js';

async function bootstrap(): Promise<void> {
  if (!env.DATABASE_URL) {
    logger.warn(
      'DATABASE_URL is not set. Please configure PostgreSQL in backend/.env before starting the server.',
    );
  } else {
    await runMigrations();
    if (env.ADMIN_PASSWORD) {
      await seedDatabase();
    }
  }

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  const simulator = getMatchSimulator({
    matchId: 'demo',
    intervalMs: env.SIMULATOR_INTERVAL_MS,
    seed: env.SIMULATOR_SEED,
    autoRestartOnComplete: true,
  });

  httpServer.listen(env.PORT, () => {
    logger.info('KRIKBUZZ LIVE backend listening', {
      port: env.PORT,
      env: env.NODE_ENV,
      clientOrigins: env.CLIENT_ORIGINS,
    });
  });

  if (env.DATABASE_URL && env.SIMULATOR_AUTOSTART) {
    await simulator.start(env.SIMULATOR_INTERVAL_MS);
  }

  const shutdown = async (signal: string) => {
    logger.info('Shutting down gracefully', { signal });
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

bootstrap().catch((err) => {
  logger.error('Fatal startup error', { error: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});
