import { defineConfig } from 'drizzle-kit';

// https://orm.drizzle.team/docs/connect-expo-sqlite
export default defineConfig({
  dialect: 'sqlite',
  driver: 'expo',
  schema: './src/db/schema.ts',
  out: './src/db/migrations',
});
