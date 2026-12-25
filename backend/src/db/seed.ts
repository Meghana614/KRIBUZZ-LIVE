import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { getDb, closeDb } from './pool.js';
import { runMigrations } from './migrate.js';
import { logger } from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);

export async function seedDatabase(): Promise<void> {
  const db = getDb();
  await runMigrations(db);

  // Seed admin user if ADMIN_PASSWORD is provided in environment
  if (env.ADMIN_PASSWORD && env.ADMIN_PASSWORD.length >= 8) {
    const email = env.ADMIN_EMAIL.trim().toLowerCase();
    const existing = await db.query('SELECT id FROM users WHERE LOWER(email) = $1', [email]);
    if (existing.rows.length === 0) {
      const hash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
      await db.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, 'admin')`,
        [env.ADMIN_NAME, email, hash],
      );
      logger.info('Seeded admin account', { email });
    } else {
      logger.info('Admin account already exists', { email });
    }
  } else {
    logger.warn('ADMIN_PASSWORD not set (or < 8 chars); skipping admin user seed.');
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  seedDatabase()
    .then(async () => {
      await closeDb();
      process.exit(0);
    })
    .catch(async (err) => {
      logger.error('Seed failed', { error: err instanceof Error ? err.message : String(err) });
      await closeDb();
      process.exit(1);
    });
}
