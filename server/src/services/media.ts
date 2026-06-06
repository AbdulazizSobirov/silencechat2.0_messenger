import path from 'node:path';
import { config } from '../config.js';

// Faqat fayl nomini xavfsiz ajratamiz (path traversal'dan himoya)
export function safeMediaPath(name: string): string | null {
  const base = path.basename(name);
  if (!base || base.includes('..') || base.includes('/') || base.includes('\\')) return null;
  return path.join(config.uploadDir, base);
}
