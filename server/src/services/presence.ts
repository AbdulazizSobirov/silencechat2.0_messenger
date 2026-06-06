import { db } from '../db/index.js';

// userId -> ulangan socketlar soni (bir foydalanuvchi bir nechta oynada bo'lishi mumkin)
const counts = new Map<number, number>();

export function isOnline(userId: number): boolean {
  return (counts.get(userId) ?? 0) > 0;
}

export function onlineSet(userIds: number[]): Set<number> {
  const s = new Set<number>();
  for (const id of userIds) if (isOnline(id)) s.add(id);
  return s;
}

/** Ulanish: true qaytsa — foydalanuvchi endi (0->1) online bo'ldi */
export function addConnection(userId: number): boolean {
  const next = (counts.get(userId) ?? 0) + 1;
  counts.set(userId, next);
  return next === 1;
}

/** Uzilish: true qaytsa — foydalanuvchi endi (1->0) offline bo'ldi */
export function removeConnection(userId: number): boolean {
  const cur = counts.get(userId) ?? 0;
  const next = Math.max(0, cur - 1);
  if (next === 0) {
    counts.delete(userId);
    db.prepare("UPDATE users SET last_seen = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?").run(userId);
    return true;
  }
  counts.set(userId, next);
  return false;
}

export function getLastSeen(userId: number): string | null {
  const row = db.prepare('SELECT last_seen AS ls FROM users WHERE id = ?').get(userId) as { ls: string | null } | undefined;
  return row?.ls ?? null;
}
