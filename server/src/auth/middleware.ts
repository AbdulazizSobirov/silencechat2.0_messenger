import type { Request, Response, NextFunction } from 'express';
import { config } from '../config.js';
import { verifyAccessToken, type AccessPayload } from './jwt.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express { interface Request { user?: AccessPayload; } }
}

const ACCESS_MAX_AGE = 15 * 60 * 1000;
const REFRESH_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

const baseCookie = () => ({
  httpOnly: true,
  secure: config.isProd,
  sameSite: 'lax' as const,
  path: '/',
});

export function setAuthCookies(res: Response, access: string, refresh: string): void {
  res.cookie(config.cookies.access, access, { ...baseCookie(), maxAge: ACCESS_MAX_AGE });
  res.cookie(config.cookies.refresh, refresh, { ...baseCookie(), maxAge: REFRESH_MAX_AGE });
}
export function clearAuthCookies(res: Response): void {
  res.clearCookie(config.cookies.access, baseCookie());
  res.clearCookie(config.cookies.refresh, baseCookie());
}
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = req.cookies?.[config.cookies.access];
  if (!token) { res.status(401).json({ error: 'Avtorizatsiya talab qilinadi' }); return; }
  try { req.user = verifyAccessToken(token); next(); }
  catch { res.status(401).json({ error: 'Token yaroqsiz yoki muddati otgan' }); }
}
