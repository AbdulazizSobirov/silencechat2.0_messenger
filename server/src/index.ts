import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import { config } from './config.js';
import { runMigrations } from './db/migrate.js';
import { authRouter } from './routes/auth.routes.js';
import { contactsRouter } from './routes/contacts.routes.js';
import { conversationsRouter } from './routes/conversations.routes.js';
import { mediaRouter } from './routes/media.routes.js';
import { usersRouter } from './routes/users.routes.js';
import { requireAuth } from './auth/middleware.js';
import { initSocket } from './socket/index.js';

runMigrations();

const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'silencechat', env: config.nodeEnv }));
app.use('/api/auth', authRouter);
app.use('/api/contacts', contactsRouter);
app.use('/api/conversations', conversationsRouter);
app.use('/api/media', mediaRouter);
app.use('/api/users', usersRouter);
app.get('/api/protected/hello', requireAuth, (req, res) =>
  res.json({ message: "Maxfiy ma'lumot — faqat kirgan foydalanuvchilar uchun.", you: req.user }));

app.use('/api', (_req, res) => res.status(404).json({ error: 'Topilmadi' }));

// --- Prod: tayyor frontend build'ini shu serverning o'zi beradi (bitta port) ---
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = process.env.CLIENT_DIST
  ? path.resolve(process.env.CLIENT_DIST)
  : path.resolve(__dirname, '../../client/dist');

if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  // SPA fallback — /api dan tashqari hamma yo'l index.html ga
  app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  console.log(`[server] frontend build beriladi: ${clientDist}`);
}

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[server] xatolik:', err);
  res.status(500).json({ error: 'Ichki server xatosi' });
});

const server = http.createServer(app);
initSocket(server);
server.listen(config.port, () => console.log(`\n  SilenceChat server → http://localhost:${config.port}  (env: ${config.nodeEnv})\n`));
