// Environment loading & validation. Defaults keep `npm start` working with no .env.
const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..', '..');
require('dotenv').config({ path: path.join(rootDir, '.env') });

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProd = NODE_ENV === 'production';

const port = Number.parseInt(process.env.PORT || '3000', 10);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error(`Invalid PORT "${process.env.PORT}" — expected an integer 1-65535`);
}

let sessionSecret = process.env.SESSION_SECRET || '';
if (!sessionSecret) {
  if (isProd) throw new Error('SESSION_SECRET must be set in production (see .env.example)');
  sessionSecret = 'dev-only-insecure-secret-change-me';
  console.warn('[env] SESSION_SECRET not set — using an insecure development default. Set one in .env.');
}

const dbPath = process.env.DB_PATH
  ? path.resolve(rootDir, process.env.DB_PATH)
  : path.join(rootDir, 'data', 'soniq.db');

module.exports = {
  rootDir,
  publicDir: path.join(rootDir, 'public'),
  NODE_ENV,
  isProd,
  port,
  host: process.env.HOST || '0.0.0.0',
  sessionSecret,
  tokenTtlSeconds: Number.parseInt(process.env.TOKEN_TTL_SECONDS || '604800', 10),
  dbPath,
  corsOrigin: process.env.CORS_ORIGIN || '*',
  ensureDataDir() {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  },
};
