import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '..');
const resolveFromRoot = (p: string) => (path.isAbsolute(p) ? p : path.resolve(serverRoot, p));

export const config = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProd: (process.env.NODE_ENV ?? 'development') === 'production',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  databasePath: resolveFromRoot(process.env.DATABASE_PATH ?? './data/silencechat.db'),
  uploadDir: resolveFromRoot(process.env.UPLOAD_DIR ?? './data/uploads'),
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? 'dev_access_secret_change_me',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev_refresh_secret_change_me',
    accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
    refreshTtl: process.env.JWT_REFRESH_TTL ?? '7d',
  },
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS ?? 12),
  cookies: { access: 'sc_access', refresh: 'sc_refresh' },
} as const;

if (config.isProd && (config.jwt.accessSecret.startsWith('dev_') || config.jwt.refreshSecret.startsWith('dev_'))) {
  throw new Error('[config] Production rejimida JWT maxfiy kalitlarini almashtirish shart.');
}
