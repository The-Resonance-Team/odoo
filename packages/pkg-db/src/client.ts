import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

/**
 * Resolve the URL on first use, not at import: apps/api loads `.env` through
 * ConfigModule after this package's entry points have been evaluated.
 * Callers own the returned client and disconnect it when done; no cached
 * client means a changed URL cannot reuse a pool or retain old credentials.
 */
export function getPrisma(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || connectionString.trim() === '') {
    throw new Error('DATABASE_URL is required');
  }

  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      max: 10,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 5_000,
    }),
  });
}
