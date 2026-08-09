import { defineConfig } from 'prisma/config';

try {
  process.loadEnvFile();
} catch {
  // Production and CI can provide DATABASE_URL directly without a .env file.
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'ts-node prisma/seed.ts',
  },
});
