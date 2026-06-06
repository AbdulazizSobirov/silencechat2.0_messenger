import { db } from '../db/index.js';

export interface ContactDTO { id: number; username: string; displayName: string; avatarPath: string | null; }
export class ContactError extends Error { constructor(public status: number, message: string) { super(message); } }

export function addContactByUsername(userId: number, username: string): ContactDTO {
  const target = db.prepare(
    'SELECT id, username, display_name AS displayName, avatar_path AS avatarPath FROM users WHERE username = ?'
  ).get(username) as ContactDTO | undefined;
  if (!target) throw new ContactError(404, 'Bunday foydalanuvchi topilmadi');
  if (target.id === userId) throw new ContactError(400, 'Ozingizni qosha olmaysiz');
  db.prepare(
    'INSERT INTO contacts (user_id, contact_id) VALUES (?, ?) ON CONFLICT(user_id, contact_id) DO NOTHING'
  ).run(userId, target.id);
  return target;
}
export function listContacts(userId: number): ContactDTO[] {
  return db.prepare(
    `SELECT u.id, u.username, u.display_name AS displayName, u.avatar_path AS avatarPath
     FROM contacts c JOIN users u ON u.id = c.contact_id
     WHERE c.user_id = ? ORDER BY u.display_name COLLATE NOCASE ASC`
  ).all(userId) as ContactDTO[];
}
