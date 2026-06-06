import { io, type Socket } from 'socket.io-client';
import { writable } from 'svelte/store';
import type {
  ServerMessage, PresencePayload, TypingPayload, StatusPayload, MsgType, Media,
  DeletedPayload, ReactionPayload,
} from './types';

const API_BASE = import.meta.env.VITE_API_BASE || '';
export const socketConnected = writable(false);
export const helloMessage = writable<string | null>(null);

let socket: Socket | null = null;
type Sub<T> = (v: T) => void;
const H = {
  msg: new Set<Sub<ServerMessage>>(), presence: new Set<Sub<PresencePayload>>(),
  typing: new Set<Sub<TypingPayload>>(), status: new Set<Sub<StatusPayload>>(),
  updated: new Set<Sub<ServerMessage>>(), deleted: new Set<Sub<DeletedPayload>>(),
  reaction: new Set<Sub<ReactionPayload>>(), reconnect: new Set<() => void>(),
};
let everConnected = false;

export function connectSocket(): Socket {
  if (socket && socket.connected) return socket;
  socket = io(API_BASE || '/', {
    withCredentials: true, transports: ['websocket', 'polling'],
    reconnection: true, reconnectionAttempts: Infinity, reconnectionDelay: 800, reconnectionDelayMax: 5000,
  });
  socket.on('connect', () => { socketConnected.set(true); if (everConnected) H.reconnect.forEach((h) => h()); everConnected = true; });
  socket.on('disconnect', () => socketConnected.set(false));
  socket.on('hello', (d: { message: string }) => helloMessage.set(d.message));
  socket.on('message:new', (m: ServerMessage) => H.msg.forEach((h) => h(m)));
  socket.on('message:updated', (m: ServerMessage) => H.updated.forEach((h) => h(m)));
  socket.on('message:deleted', (p: DeletedPayload) => H.deleted.forEach((h) => h(p)));
  socket.on('reaction:update', (p: ReactionPayload) => H.reaction.forEach((h) => h(p)));
  socket.on('presence:update', (p: PresencePayload) => H.presence.forEach((h) => h(p)));
  socket.on('typing', (p: TypingPayload) => H.typing.forEach((h) => h(p)));
  socket.on('message:status', (p: StatusPayload) => H.status.forEach((h) => h(p)));
  return socket;
}
export function disconnectSocket(): void {
  socket?.disconnect(); socket = null; everConnected = false; socketConnected.set(false); helloMessage.set(null);
}
export function getSocket(): Socket | null { return socket; }

export const onNewMessage = (cb: Sub<ServerMessage>) => { H.msg.add(cb); return () => H.msg.delete(cb); };
export const onMessageUpdated = (cb: Sub<ServerMessage>) => { H.updated.add(cb); return () => H.updated.delete(cb); };
export const onMessageDeleted = (cb: Sub<DeletedPayload>) => { H.deleted.add(cb); return () => H.deleted.delete(cb); };
export const onReaction = (cb: Sub<ReactionPayload>) => { H.reaction.add(cb); return () => H.reaction.delete(cb); };
export const onPresence = (cb: Sub<PresencePayload>) => { H.presence.add(cb); return () => H.presence.delete(cb); };
export const onTyping = (cb: Sub<TypingPayload>) => { H.typing.add(cb); return () => H.typing.delete(cb); };
export const onStatus = (cb: Sub<StatusPayload>) => { H.status.add(cb); return () => H.status.delete(cb); };
export const onReconnect = (cb: () => void) => { H.reconnect.add(cb); return () => H.reconnect.delete(cb); };

export function joinConversation(conversationId: number): void { socket?.emit('conversation:join', { conversationId }); }
export function emitTyping(conversationId: number, isTyping: boolean): void { socket?.emit(isTyping ? 'typing:start' : 'typing:stop', { conversationId }); }
export function emitDelivered(messageId: number): void { socket?.emit('message:delivered', { messageId }); }
export function emitRead(conversationId: number, uptoSeq: number): void { socket?.emit('conversation:read', { conversationId, uptoSeq }); }

export interface SendPayload { conversationId: number; clientId: string; content: string; type?: MsgType; media?: Media | null; replyToId?: number; forwardedFromId?: number; }
export interface SendAck { ok: boolean; clientId?: string; message?: ServerMessage; error?: string; }
function emitAck<T>(event: string, payload: unknown, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const s = socket;
    if (!s || !s.connected) { resolve(fallback); return; }
    s.timeout(8000).emit(event, payload, (err: unknown, ack: T) => resolve(err ? fallback : ack));
  });
}
export const sendMessageSocket = (p: SendPayload) => emitAck<SendAck>('message:send', p, { ok: false, error: 'Ulanish yo\u2018q' });
export const syncConversation = (conversationId: number, afterSeq: number) =>
  emitAck<{ ok: boolean; messages: ServerMessage[] }>('conversation:sync', { conversationId, afterSeq }, { ok: false, messages: [] }).then((a) => a.messages || []);
export const editMessageSocket = (messageId: number, content: string) =>
  emitAck<{ ok: boolean; message?: ServerMessage }>('message:edit', { messageId, content }, { ok: false });
export const deleteMessageSocket = (messageId: number) =>
  emitAck<{ ok: boolean }>('message:delete', { messageId }, { ok: false });
export const reactMessageSocket = (messageId: number, emoji: string) =>
  emitAck<{ ok: boolean; added?: boolean; counts?: { emoji: string; count: number }[] }>('message:react', { messageId, emoji }, { ok: false });
