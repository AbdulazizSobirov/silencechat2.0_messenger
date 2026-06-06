import jwt from 'jsonwebtoken';
import type { SignOptions } from 'jsonwebtoken';
import { config } from '../config.js';

export interface AccessPayload { uid: number; username: string; }
export interface RefreshPayload { uid: number; }

export const signAccessToken = (p: AccessPayload) =>
  jwt.sign(p, config.jwt.accessSecret, { expiresIn: config.jwt.accessTtl } as SignOptions);
export const signRefreshToken = (p: RefreshPayload) =>
  jwt.sign(p, config.jwt.refreshSecret, { expiresIn: config.jwt.refreshTtl } as SignOptions);
export const verifyAccessToken = (t: string) => jwt.verify(t, config.jwt.accessSecret) as AccessPayload;
export const verifyRefreshToken = (t: string) => jwt.verify(t, config.jwt.refreshSecret) as RefreshPayload;
