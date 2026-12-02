import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: 'prisma',
  migrations: {
    path: env('LEGACY_MIGRATIONS_DIR'),
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
