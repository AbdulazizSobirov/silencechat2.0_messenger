import { db } from '../db/index.js';
import { accentFor } from './accent.js';
import { isOnline, getLastSeen } from './presence.js';
import { unreadCount } from './messages.js';

export interface ConversationRow {
  id: number; type: 'direct' | 'group'; title: string | null;
  avatar_path: string | null; accent: string | null; owner_id: number | null; created_at: string;
}

export function isMember(conversationId: number, userId: number): boolean {
  return !!db.prepare('SELECT 1 FROM conversation_members WHERE conversation_id = ? AND user_id = ?')
    .get(conversationId, userId);
}
export function memberConversationIds(userId: number): number[] {
  return db.prepare('SELECT conversation_id AS id FROM conversation_members WHERE user_id = ?')
    .all(userId).map((r: any) => r.id as number);
}
export function otherMemberIds(conversationId: number, exceptUserId: number): number[] {
  return db.prepare('SELECT user_id AS id FROM conversation_members WHERE conversation_id = ? AND user_id != ?')
    .all(conversationId, exceptUserId).map((r: any) => r.id as number);
}
export function memberCount(conversationId: number): number {
  const r = db.prepare('SELECT COUNT(*) AS n FROM conversation_members WHERE conversation_id = ?').get(conversationId) as { n: number };
  return r?.n ?? 0;
}
export interface MemberInfo { id: number; username: string; displayName: string; role: string; online: boolean; }
export function listMembers(conversationId: number): MemberInfo[] {
  const rows = db.prepare(
    `SELECT u.id, u.username, u.display_name AS displayName, m.role
     FROM conversation_members m JOIN users u ON u.id = m.user_id
     WHERE m.conversation_id = ? ORDER BY m.role DESC, u.display_name COLLATE NOCASE ASC`
  ).all(conversationId) as Omit<MemberInfo, 'online'>[];
  return rows.map((r) => ({ ...r, online: isOnline(r.id) }));
}

export const getOrCreateDirect = db.transaction((userA: number, userB: number): ConversationRow => {
  const existing = db.prepare(
    `SELECT c.* FROM conversations c
     JOIN conversation_members m1 ON m1.conversation_id = c.id AND m1.user_id = ?
     JOIN conversation_members m2 ON m2.conversation_id = c.id AND m2.user_id = ?
     WHERE c.type = 'direct' LIMIT 1`
  ).get(userA, userB) as ConversationRow | undefined;
  if (existing) return existing;
  const accent = accentFor(userA + userB);
  const info = db.prepare(`INSERT INTO conversations (type, accent, owner_id) VALUES ('direct', ?, NULL)`).run(accent);
  const convId = info.lastInsertRowid as number;
  const add = db.prepare(`INSERT INTO conversation_members (conversation_id, user_id, role) VALUES (?, ?, 'member')`);
  add.run(convId, userA); add.run(convId, userB);
  db.prepare('INSERT INTO conversation_seq (conversation_id, last_seq) VALUES (?, 0)').run(convId);
  return db.prepare('SELECT * FROM conversations WHERE id = ?').get(convId) as ConversationRow;
});

export const createGroup = db.transaction((ownerId: number, title: string, memberIds: number[]): ConversationRow => {
  const info = db.prepare(`INSERT INTO conversations (type, title, accent, owner_id) VALUES ('group', ?, ?, ?)`)
    .run(title, '', ownerId);
  const convId = info.lastInsertRowid as number;
  db.prepare('UPDATE conversations SET accent = ? WHERE id = ?').run(accentFor(convId + 3), convId);
  const add = db.prepare(`INSERT INTO conversation_members (conversation_id, user_id, role) VALUES (?, ?, ?)
                          ON CONFLICT(conversation_id, user_id) DO NOTHING`);
  add.run(convId, ownerId, 'owner');
  for (const uid of memberIds) if (uid !== ownerId) add.run(convId, uid, 'member');
  db.prepare('INSERT INTO conversation_seq (conversation_id, last_seq) VALUES (?, 0)').run(convId);
  return db.prepare('SELECT * FROM conversations WHERE id = ?').get(convId) as ConversationRow;
});

export function addMember(conversationId: number, userId: number): void {
  db.prepare(`INSERT INTO conversation_members (conversation_id, user_id, role) VALUES (?, ?, 'member')
              ON CONFLICT(conversation_id, user_id) DO NOTHING`).run(conversationId, userId);
}

export interface PeerInfo { id: number; username: string; displayName: string; avatarPath: string | null; online: boolean; lastSeen: string | null; }
export interface ConversationListItem {
  id: number; type: 'direct' | 'group'; accent: string | null;
  peer: PeerInfo | null; title: string | null; memberCount: number; unread: number;
  lastMessage: { content: string; type: string; createdAt: string; senderId: number } | null;
}

function peerOf(convId: number, userId: number): PeerInfo | null {
  const p = db.prepare(
    `SELECT u.id, u.username, u.display_name AS displayName, u.avatar_path AS avatarPath
     FROM conversation_members m JOIN users u ON u.id = m.user_id
     WHERE m.conversation_id = ? AND m.user_id != ? LIMIT 1`
  ).get(convId, userId) as Omit<PeerInfo, 'online' | 'lastSeen'> | undefined;
  return p ? { ...p, online: isOnline(p.id), lastSeen: getLastSeen(p.id) } : null;
}

export function getConversationFor(convId: number, userId: number): ConversationListItem | null {
  const c = db.prepare('SELECT * FROM conversations WHERE id = ?').get(convId) as ConversationRow | undefined;
  if (!c) return null;
  return {
    id: c.id, type: c.type, accent: c.accent, title: c.title,
    peer: c.type === 'direct' ? peerOf(c.id, userId) : null,
    memberCount: memberCount(c.id), unread: unreadCount(c.id, userId), lastMessage: null,
  };
}

export function listForUser(userId: number): ConversationListItem[] {
  const convs = db.prepare(
    `SELECT c.* FROM conversations c JOIN conversation_members m ON m.conversation_id = c.id
     WHERE m.user_id = ? ORDER BY c.id DESC`
  ).all(userId) as ConversationRow[];

  const items = convs.map((c) => {
    const last = db.prepare(
      `SELECT content, type, created_at AS createdAt, sender_id AS senderId
       FROM messages WHERE conversation_id = ? AND deleted_for = 'none'
       ORDER BY server_seq DESC LIMIT 1`
    ).get(c.id) as ConversationListItem['lastMessage'];
    return {
      id: c.id, type: c.type, accent: c.accent, title: c.title,
      peer: c.type === 'direct' ? peerOf(c.id, userId) : null,
      memberCount: memberCount(c.id), unread: unreadCount(c.id, userId), lastMessage: last ?? null,
    } as ConversationListItem;
  });
  items.sort((a, b) => {
    const ta = a.lastMessage ? Date.parse(a.lastMessage.createdAt) : 0;
    const tb = b.lastMessage ? Date.parse(b.lastMessage.createdAt) : 0;
    return tb - ta || b.id - a.id;
  });
  return items;
}
