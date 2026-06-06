import type { Server as HttpServer } from 'node:http';
import { Server as SocketServer } from 'socket.io';
import type { Socket } from 'socket.io';
import * as cookie from 'cookie';
import { config } from '../config.js';
import { verifyAccessToken } from '../auth/jwt.js';
import { isMember, memberConversationIds, otherMemberIds } from '../services/conversations.js';
import {
  createMessage, getMessageDTO, markDelivered, markReadUpto, getMessage, messagesAfter,
  editMessage, deleteMessage, toggleReaction,
} from '../services/messages.js';
import { addConnection, removeConnection, getLastSeen } from '../services/presence.js';
import { sendMessageSchema, typingSchema, deliveredSchema, readSchema, syncSchema,
  editMessageSchema, deleteMessageSchema, reactSchema } from '../validation/schemas.js';

export interface SocketUser { uid: number; username: string; }
declare module 'socket.io' { interface Socket { user?: SocketUser; } }

let io: SocketServer | null = null;
export const getIO = () => io;
export const roomFor = (conversationId: number) => `conv:${conversationId}`;

export function initSocket(httpServer: HttpServer): SocketServer {
  io = new SocketServer(httpServer, { cors: { origin: config.corsOrigin, credentials: true } });

  io.use((socket: Socket, next) => {
    try {
      const raw = socket.handshake.headers.cookie;
      if (!raw) return next(new Error('unauthorized'));
      const token = cookie.parse(raw)[config.cookies.access];
      if (!token) return next(new Error('unauthorized'));
      const payload = verifyAccessToken(token);
      socket.user = { uid: payload.uid, username: payload.username };
      next();
    } catch { next(new Error('unauthorized')); }
  });

  io.on('connection', (socket: Socket) => {
    const user = socket.user!;
    const convIds = memberConversationIds(user.uid);
    socket.join(`user:${user.uid}`);
    for (const id of convIds) socket.join(roomFor(id));

    if (addConnection(user.uid)) {
      for (const id of convIds) socket.to(roomFor(id)).emit('presence:update', { userId: user.uid, online: true, lastSeen: null });
    }

    socket.emit('hello', { message: `Salom, ${user.username}!`, at: new Date().toISOString() });

    socket.on('conversation:join', (data: { conversationId?: number }) => {
      const cid = Number(data?.conversationId);
      if (Number.isInteger(cid) && isMember(cid, user.uid)) socket.join(roomFor(cid));
    });

    socket.on('message:send', (payload: unknown, ack?: (res: unknown) => void) => {
      const parsed = sendMessageSchema.safeParse(payload);
      if (!parsed.success) { ack?.({ ok: false, error: parsed.error.issues[0]?.message ?? 'Notogri xabar' }); return; }
      const d = parsed.data;
      if (!isMember(d.conversationId, user.uid)) { ack?.({ ok: false, error: 'Bu suhbatga ruxsat yoq' }); return; }
      const messageId = createMessage({
        conversationId: d.conversationId, senderId: user.uid, content: d.content, type: d.type,
        media: d.media ?? null, replyToId: d.replyToId ?? null, forwardedFromId: d.forwardedFromId ?? null,
      });
      const message = getMessageDTO(messageId, user.uid)!;
      ack?.({ ok: true, clientId: d.clientId, message });
      socket.to(roomFor(d.conversationId)).emit('message:new', message);
    });

    socket.on('typing:start', (p: unknown) => {
      const r = typingSchema.safeParse(p);
      if (!r.success || !isMember(r.data.conversationId, user.uid)) return;
      socket.to(roomFor(r.data.conversationId)).emit('typing', { conversationId: r.data.conversationId, userId: user.uid, username: user.username, isTyping: true });
    });
    socket.on('typing:stop', (p: unknown) => {
      const r = typingSchema.safeParse(p);
      if (!r.success) return;
      socket.to(roomFor(r.data.conversationId)).emit('typing', { conversationId: r.data.conversationId, userId: user.uid, username: user.username, isTyping: false });
    });

    socket.on('message:delivered', (p: unknown) => {
      const r = deliveredSchema.safeParse(p);
      if (!r.success) return;
      const msg = getMessage(r.data.messageId);
      if (!msg || !isMember(msg.conversation_id, user.uid) || msg.sender_id === user.uid) return;
      markDelivered(msg.id, user.uid);
      io!.to(`user:${msg.sender_id}`).emit('message:status', { conversationId: msg.conversation_id, messageId: msg.id, state: 'delivered', byUserId: user.uid });
    });

    socket.on('conversation:read', (p: unknown) => {
      const r = readSchema.safeParse(p);
      if (!r.success || !isMember(r.data.conversationId, user.uid)) return;
      markReadUpto(r.data.conversationId, user.uid, r.data.uptoSeq);
      for (const other of otherMemberIds(r.data.conversationId, user.uid)) {
        io!.to(`user:${other}`).emit('message:status', { conversationId: r.data.conversationId, state: 'read', uptoSeq: r.data.uptoSeq, byUserId: user.uid });
      }
    });

    socket.on('conversation:sync', (p: unknown, ack?: (res: unknown) => void) => {
      const r = syncSchema.safeParse(p);
      if (!r.success || !isMember(r.data.conversationId, user.uid)) { ack?.({ ok: false, messages: [] }); return; }
      ack?.({ ok: true, messages: messagesAfter(r.data.conversationId, user.uid, r.data.afterSeq) });
    });

    socket.on('message:edit', (p: unknown, ack?: (r: unknown) => void) => {
      const r = editMessageSchema.safeParse(p);
      if (!r.success) { ack?.({ ok: false }); return; }
      const msg = getMessage(r.data.messageId);
      if (!msg || msg.sender_id !== user.uid) { ack?.({ ok: false }); return; }
      if (!editMessage(r.data.messageId, user.uid, r.data.content)) { ack?.({ ok: false }); return; }
      const dto = getMessageDTO(r.data.messageId, user.uid)!;
      ack?.({ ok: true, message: dto });
      socket.to(roomFor(msg.conversation_id)).emit('message:updated', dto);
    });

    socket.on('message:delete', (p: unknown, ack?: (r: unknown) => void) => {
      const r = deleteMessageSchema.safeParse(p);
      if (!r.success) { ack?.({ ok: false }); return; }
      const msg = getMessage(r.data.messageId);
      if (!msg || msg.sender_id !== user.uid) { ack?.({ ok: false }); return; }
      deleteMessage(r.data.messageId, user.uid);
      ack?.({ ok: true });
      io!.to(roomFor(msg.conversation_id)).emit('message:deleted', { conversationId: msg.conversation_id, messageId: msg.id });
    });

    socket.on('message:react', (p: unknown, ack?: (r: unknown) => void) => {
      const r = reactSchema.safeParse(p);
      if (!r.success) { ack?.({ ok: false }); return; }
      const msg = getMessage(r.data.messageId);
      if (!msg || !isMember(msg.conversation_id, user.uid)) { ack?.({ ok: false }); return; }
      const { added, counts } = toggleReaction(r.data.messageId, user.uid, r.data.emoji);
      ack?.({ ok: true, added, counts });
      socket.to(roomFor(msg.conversation_id)).emit('reaction:update', {
        conversationId: msg.conversation_id, messageId: msg.id, counts,
      });
    });

    socket.on('ping:check', (_d, ack?: (r: unknown) => void) => ack?.({ pong: true, at: new Date().toISOString() }));

    socket.on('disconnect', () => {
      if (removeConnection(user.uid)) {
        const ls = getLastSeen(user.uid);
        for (const id of convIds) socket.to(roomFor(id)).emit('presence:update', { userId: user.uid, online: false, lastSeen: ls });
      }
    });
  });
  return io;
}
