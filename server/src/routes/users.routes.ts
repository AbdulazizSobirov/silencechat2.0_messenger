import { Router } from 'express';
import type { Request, Response } from 'express';
import { requireAuth } from '../auth/middleware.js';
import { searchUsers, getPublicUser } from '../services/users.js';

export const usersRouter = Router();
usersRouter.use(requireAuth);

usersRouter.get('/search', (req: Request, res: Response) => {
  const q = String(req.query.q ?? '').trim();
  if (q.length < 1) { res.json({ users: [] }); return; }
  res.json({ users: searchUsers(q, req.user!.uid) });
});

usersRouter.get('/:id', (req: Request, res: Response) => {
  const u = getPublicUser(Number(req.params.id));
  if (!u) { res.status(404).json({ error: 'Topilmadi' }); return; }
  res.json({ user: u });
});
