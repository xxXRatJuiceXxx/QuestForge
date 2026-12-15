import { resolve } from 'node:path';
import { config } from 'dotenv';

config({
  path: resolve(import.meta.dirname, '../../../.env.test'),
});

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('Missing database connection string');
}

let databaseUrl: URL;

try {
  databaseUrl = new URL(connectionString);
} catch {
  throw new Error('Invalid database URL');
}
const isPostgres = ['postgresql:', 'postgres:'].includes(databaseUrl.protocol);

if (!isPostgres || databaseUrl.pathname !== '/questforge_test') {
  throw new Error('E2E разрешены только для базы questforge_test');
}
