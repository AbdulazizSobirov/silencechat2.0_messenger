import { db } from '../db/index.js';

export interface MessageRow {
  id: number; conversation_id: number; sender_id: number; type: string; content: string;
  reply_to_id: number | null; forwarded_from_id: number | null; edited_at: string | null;
  deleted_for: string; server_seq: number; created_at: string;
}
export type Receipt = 'sent' | 'delivered' | 'read';
export interface MediaDTO { url: string; mime: string; size: number; name: string | null; }
export interface ReplyDTO { id: number; senderId: number; senderName: string; type: string; content: string; }
export interface ReactionDTO { emoji: string; count: number; mine: boolean; }
export interface MessageDTO {
  id: number; conversationId: number; senderId: number; senderName: string;
  type: string; content: string; serverSeq: number; createdAt: string;
  receipt?: Receipt; media?: MediaDTO | null; replyTo?: ReplyDTO | null; forwarded?: boolean;
  editedAt?: string | null; reactions?: ReactionDTO[];
}

export interface CreateMessageInput {
  conversationId: number; senderId: number; content: string;
  type?: 'text' | 'image' | 'file' | 'sticker';
  media?: { url: string; mime: string; size: number; name?: string } | null;
  replyToId?: number | null; forwardedFromId?: number | null;
}

export const createMessage = db.transaction((input: CreateMessageInput): number => {
  const { conversationId, senderId, content, type = 'text', media, replyToId, forwardedFromId } = input;
  db.prepare(
    `INSERT INTO conversation_seq (conversation_id, last_seq) VALUES (?, 1)
     ON CONFLICT(conversation_id) DO UPDATE SET last_seq = last_seq + 1`
  ).run(conversationId);
  const { last_seq } = db.prepare('SELECT last_seq FROM conversation_seq WHERE conversation_id = ?')
    .get(conversationId) as { last_seq: number };
  const info = db.prepare(
    `INSERT INTO messages (conversation_id, sender_id, type, content, reply_to_id, forwarded_from_id, server_seq)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(conversationId, senderId, type, content, replyToId ?? null, forwardedFromId ?? null, last_seq);
  const messageId = info.lastInsertRowid as number;
  if (media) {
    db.prepare(
      `INSERT INTO media (message_id, path, mime, size, original_name) VALUES (?, ?, ?, ?, ?)`
    ).run(messageId, media.url, media.mime, media.size, media.name ?? null);
  }
  return messageId;
});

function senderName(userId: number): string {
  const r = db.prepare('SELECT display_name AS n FROM users WHERE id = ?').get(userId) as { n: string } | undefined;
  return r?.n ?? 'Foydalanuvchi';
}

function peerState(messageId: number, senderId: number): string | null {
  const r = db.prepare(
    `SELECT CASE MAX(CASE state WHEN 'read' THEN 2 WHEN 'delivered' THEN 1 ELSE 0 END)
              WHEN 2 THEN 'read' WHEN 1 THEN 'delivered' ELSE NULL END AS s
     FROM message_status WHERE message_id = ? AND user_id != ?`
  ).get(messageId, senderId) as { s: string | null } | undefined;
  return r?.s ?? null;
}

function mediaFor(messageId: number): MediaDTO | null {
  const m = db.prepare('SELECT path, mime, size, original_name AS name FROM media WHERE message_id = ? LIMIT 1')
    .get(messageId) as { path: string; mime: string; size: number; name: string | null } | undefined;
  return m ? { url: m.path, mime: m.mime, size: m.size, name: m.name } : null;
}

function replyFor(replyToId: number | null): ReplyDTO | null {
  if (!replyToId) return null;
  const r = db.prepare('SELECT id, sender_id AS senderId, type, content FROM messages WHERE id = ?')
    .get(replyToId) as { id: number; senderId: number; type: string; content: string } | undefined;
  if (!r) return null;
  return { id: r.id, senderId: r.senderId, senderName: senderName(r.senderId), type: r.type, content: r.content };
}

export function reactionsForViewer(messageId: number, viewerId: number): ReactionDTO[] {
  const rows = db.prepare(
    `SELECT emoji, COUNT(*) AS count, MAX(CASE WHEN user_id = ? THEN 1 ELSE 0 END) AS mine
     FROM message_reactions WHERE message_id = ? GROUP BY emoji ORDER BY count DESC, emoji ASC`
  ).all(viewerId, messageId) as { emoji: string; count: number; mine: number }[];
  return rows.map((r) => ({ emoji: r.emoji, count: r.count, mine: !!r.mine }));
}

export function buildDTO(row: MessageRow, viewerId: number): MessageDTO {
  const dto: MessageDTO = {
    id: row.id, conversationId: row.conversation_id, senderId: row.sender_id,
    senderName: senderName(row.sender_id), type: row.type, content: row.content,
    serverSeq: row.server_seq, createdAt: row.created_at,
    media: mediaFor(row.id), replyTo: replyFor(row.reply_to_id),
    forwarded: !!row.forwarded_from_id, editedAt: row.edited_at,
    reactions: reactionsForViewer(row.id, viewerId),
  };
  if (row.sender_id === viewerId) dto.receipt = (peerState(row.id, row.sender_id) as Receipt) ?? 'sent';
  return dto;
}

export function editMessage(messageId: number, senderId: number, content: string): boolean {
  const info = db.prepare(
    `UPDATE messages SET content = ?, edited_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
     WHERE id = ? AND sender_id = ? AND deleted_for = 'none'`
  ).run(content, messageId, senderId);
  return info.changes > 0;
}

export function deleteMessage(messageId: number, senderId: number): boolean {
  const info = db.prepare(
    `UPDATE messages SET deleted_for = 'all', content = '' WHERE id = ? AND sender_id = ?`
  ).run(messageId, senderId);
  return info.changes > 0;
}

// reaksiyani almashtiradi; qaytaradi: { added, counts }
export function toggleReaction(messageId: number, userId: number, emoji: string): { added: boolean; counts: { emoji: string; count: number }[] } {
  const existing = db.prepare('SELECT 1 FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?')
    .get(messageId, userId, emoji);
  if (existing) {
    db.prepare('DELETE FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?').run(messageId, userId, emoji);
  } else {
    db.prepare('INSERT INTO message_reactions (message_id, user_id, emoji) VALUES (?, ?, ?)').run(messageId, userId, emoji);
  }
  const counts = db.prepare('SELECT emoji, COUNT(*) AS count FROM message_reactions WHERE message_id = ? GROUP BY emoji ORDER BY count DESC')
    .all(messageId) as { emoji: string; count: number }[];
  return { added: !existing, counts };
}

export function getMessage(messageId: number): MessageRow | undefined {
  return db.prepare('SELECT * FROM messages WHERE id = ?').get(messageId) as MessageRow | undefined;
}
export function getMessageDTO(messageId: number, viewerId: number): MessageDTO | null {
  const row = getMessage(messageId);
  return row ? buildDTO(row, viewerId) : null;
}

export function listMessages(conversationId: number, viewerId: number, limit = 200): MessageDTO[] {
  const rows = db.prepare(
    `SELECT * FROM messages WHERE conversation_id = ? AND deleted_for = 'none'
     ORDER BY server_seq ASC LIMIT ?`
  ).all(conversationId, limit) as MessageRow[];
  return rows.map((r) => buildDTO(r, viewerId));
}
export function messagesAfter(conversationId: number, viewerId: number, afterSeq: number): MessageDTO[] {
  const rows = db.prepare(
    `SELECT * FROM messages WHERE conversation_id = ? AND deleted_for = 'none' AND server_seq > ?
     ORDER BY server_seq ASC`
  ).all(conversationId, afterSeq) as MessageRow[];
  return rows.map((r) => buildDTO(r, viewerId));
}

export function markDelivered(messageId: number, userId: number): void {
  db.prepare(
    `INSERT INTO message_status (message_id, user_id, state) VALUES (?, ?, 'delivered')
     ON CONFLICT(message_id, user_id) DO NOTHING`
  ).run(messageId, userId);
}
export const markReadUpto = db.transaction((conversationId: number, userId: number, uptoSeq: number) => {
  const msgs = db.prepare(
    `SELECT id FROM messages WHERE conversation_id = ? AND server_seq <= ? AND sender_id != ? AND deleted_for = 'none'`
  ).all(conversationId, uptoSeq, userId) as { id: number }[];
  const up = db.prepare(
    `INSERT INTO message_status (message_id, user_id, state) VALUES (?, ?, 'read')
     ON CONFLICT(message_id, user_id) DO UPDATE SET state = 'read', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`
  );
  for (const m of msgs) up.run(m.id, userId);
  db.prepare(`UPDATE conversation_members SET last_read_seq = MAX(last_read_seq, ?) WHERE conversation_id = ? AND user_id = ?`)
    .run(uptoSeq, conversationId, userId);
});
export function unreadCount(conversationId: number, userId: number): number {
  const row = db.prepare(
    `SELECT COUNT(*) AS n FROM messages
     WHERE conversation_id = ? AND sender_id != ? AND deleted_for = 'none'
       AND server_seq > (SELECT last_read_seq FROM conversation_members WHERE conversation_id = ? AND user_id = ?)`
  ).get(conversationId, userId, conversationId, userId) as { n: number };
  return row?.n ?? 0;
}
