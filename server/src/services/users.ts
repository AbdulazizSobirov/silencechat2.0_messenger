import { db } from '../db/index.js';
import { isOnline, getLastSeen } from './presence.js';

export interface PublicUser { id: number; username: string; displayName: string; bio: string; avatarPath: string | null; online?: boolean; lastSeen?: string | null; }

export function searchUsers(q: string, excludeId: number, limit = 20): PublicUser[] {
  const like = `%${q}%`;
  return db.prepare(
    `SELECT id, username, display_name AS displayName, bio, avatar_path AS avatarPath
     FROM users WHERE id != ? AND (username LIKE ? OR display_name LIKE ?)
     ORDER BY display_name COLLATE NOCASE ASC LIMIT ?`
  ).all(excludeId, like, like, limit) as PublicUser[];
}

export function getPublicUser(id: number): PublicUser | null {
  const u = db.prepare(
    'SELECT id, username, display_name AS displayName, bio, avatar_path AS avatarPath FROM users WHERE id = ?'
  ).get(id) as PublicUser | undefined;
  if (!u) return null;
  return { ...u, online: isOnline(u.id), lastSeen: getLastSeen(u.id) };
}

export function updateProfile(id: number, fields: { displayName?: string; bio?: string; avatarPath?: string | null }): void {
  const sets: string[] = []; const vals: any[] = [];
  if (fields.displayName !== undefined) { sets.push('display_name = ?'); vals.push(fields.displayName); }
  if (fields.bio !== undefined) { sets.push('bio = ?'); vals.push(fields.bio); }
  if (fields.avatarPath !== undefined) { sets.push('avatar_path = ?'); vals.push(fields.avatarPath); }
  if (!sets.length) return;
  vals.push(id);
  db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
}
