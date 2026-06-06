import { Router } from 'express';
import type { Request, Response } from 'express';
import { db } from '../db/index.js';
import { hashPassword, verifyPassword } from '../auth/password.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../auth/jwt.js';
import { setAuthCookies, clearAuthCookies, requireAuth } from '../auth/middleware.js';
import { rateLimit } from '../auth/rateLimit.js';
import { registerSchema, loginSchema, updateProfileSchema } from '../validation/schemas.js';
import { updateProfile } from '../services/users.js';
import { config } from '../config.js';

export const authRouter = Router();

interface UserRow {
  id: number; username: string; password_hash: string; display_name: string;
  bio: string; avatar_path: string | null; created_at: string;
}
const publicUser = (u: UserRow) => ({
  id: u.id, username: u.username, displayName: u.display_name,
  bio: u.bio, avatarPath: u.avatar_path, createdAt: u.created_at,
});
const authLimiter = rateLimit({ windowMs: 60_000, max: 10, message: 'Juda kop urinish. 1 daqiqadan keyin qayta uring.' });

function issueSession(res: Response, user: UserRow): void {
  setAuthCookies(res, signAccessToken({ uid: user.id, username: user.username }), signRefreshToken({ uid: user.id }));
}

authRouter.post('/register', authLimiter, async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Notogri malumot' }); return; }
  const { username, password, displayName } = parsed.data;
  if (db.prepare('SELECT id FROM users WHERE username = ?').get(username)) {
    res.status(409).json({ error: 'Bu username allaqachon band' }); return;
  }
  const info = db.prepare('INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)')
    .run(username, await hashPassword(password), displayName);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid as number) as UserRow;
  issueSession(res, user);
  res.status(201).json({ user: publicUser(user) });
});

authRouter.post('/login', authLimiter, async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Notogri malumot' }); return; }
  const { username, password } = parsed.data;
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as UserRow | undefined;
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    res.status(401).json({ error: 'Username yoki parol notogri' }); return;
  }
  issueSession(res, user);
  res.json({ user: publicUser(user) });
});

authRouter.post('/refresh', (req: Request, res: Response) => {
  const token = req.cookies?.[config.cookies.refresh];
  if (!token) { res.status(401).json({ error: 'Refresh token yoq' }); return; }
  try {
    const payload = verifyRefreshToken(token);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.uid) as UserRow | undefined;
    if (!user) { clearAuthCookies(res); res.status(401).json({ error: 'Foydalanuvchi topilmadi' }); return; }
    issueSession(res, user);
    res.json({ user: publicUser(user) });
  } catch { clearAuthCookies(res); res.status(401).json({ error: 'Refresh token yaroqsiz' }); }
});

authRouter.post('/logout', (_req: Request, res: Response) => { clearAuthCookies(res); res.json({ ok: true }); });

authRouter.get('/me', requireAuth, (req: Request, res: Response) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.uid) as UserRow | undefined;
  if (!user) { res.status(404).json({ error: 'Foydalanuvchi topilmadi' }); return; }
  res.json({ user: publicUser(user) });
});

authRouter.patch('/me', requireAuth, (req: Request, res: Response) => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Notogri malumot' }); return; }
  updateProfile(req.user!.uid, parsed.data);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.uid) as UserRow;
  res.json({ user: publicUser(user) });
});
