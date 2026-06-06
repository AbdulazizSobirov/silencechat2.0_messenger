import { Router } from 'express';
import type { Request, Response } from 'express';
import { requireAuth } from '../auth/middleware.js';
import {
  listForUser, getOrCreateDirect, createGroup, addMember, isMember,
  getConversationFor, listMembers,
} from '../services/conversations.js';
import { listMessages } from '../services/messages.js';
import { directConversationSchema, groupConversationSchema, addMemberSchema } from '../validation/schemas.js';
import { getIO, roomFor } from '../socket/index.js';

export const conversationsRouter = Router();
conversationsRouter.use(requireAuth);

conversationsRouter.get('/', (req: Request, res: Response) =>
  res.json({ conversations: listForUser(req.user!.uid) }));

conversationsRouter.post('/direct', (req: Request, res: Response) => {
  const parsed = directConversationSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Notogri malumot' }); return; }
  const me = req.user!.uid;
  const conv = getOrCreateDirect(me, parsed.data.peerId);
  const io = getIO();
  if (io) { io.in(`user:${me}`).socketsJoin(roomFor(conv.id)); io.in(`user:${parsed.data.peerId}`).socketsJoin(roomFor(conv.id)); }
  res.status(201).json({ conversation: conv });
});

conversationsRouter.post('/group', (req: Request, res: Response) => {
  const parsed = groupConversationSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Notogri malumot' }); return; }
  const me = req.user!.uid;
  const conv = createGroup(me, parsed.data.title, parsed.data.memberIds);
  const io = getIO();
  if (io) {
    io.in(`user:${me}`).socketsJoin(roomFor(conv.id));
    for (const uid of parsed.data.memberIds) io.in(`user:${uid}`).socketsJoin(roomFor(conv.id));
  }
  res.status(201).json({ conversation: getConversationFor(conv.id, me) });
});

conversationsRouter.get('/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!isMember(id, req.user!.uid)) { res.status(403).json({ error: 'Ruxsat yoq' }); return; }
  res.json({ conversation: getConversationFor(id, req.user!.uid) });
});

conversationsRouter.get('/:id/members', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!isMember(id, req.user!.uid)) { res.status(403).json({ error: 'Ruxsat yoq' }); return; }
  res.json({ members: listMembers(id) });
});

conversationsRouter.post('/:id/members', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!isMember(id, req.user!.uid)) { res.status(403).json({ error: 'Ruxsat yoq' }); return; }
  const parsed = addMemberSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Notogri malumot' }); return; }
  addMember(id, parsed.data.userId);
  const io = getIO();
  if (io) io.in(`user:${parsed.data.userId}`).socketsJoin(roomFor(id));
  res.status(201).json({ members: listMembers(id) });
});

conversationsRouter.get('/:id/messages', (req: Request, res: Response) => {
  const conversationId = Number(req.params.id);
  if (!Number.isInteger(conversationId)) { res.status(400).json({ error: 'Notogri suhbat ID' }); return; }
  if (!isMember(conversationId, req.user!.uid)) { res.status(403).json({ error: 'Bu suhbatga ruxsat yoq' }); return; }
  res.json({ messages: listMessages(conversationId, req.user!.uid) });
});
