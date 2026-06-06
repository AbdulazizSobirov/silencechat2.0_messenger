import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Router } from 'express';
import type { Request, Response } from 'express';
import multer from 'multer';
import { requireAuth } from '../auth/middleware.js';
import { config } from '../config.js';
import { safeMediaPath } from '../services/media.js';

fs.mkdirSync(config.uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, config.uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).slice(0, 12).replace(/[^a-zA-Z0-9.]/g, '');
    cb(null, `${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 25 * 1024 * 1024 } }); // 25MB

export const mediaRouter = Router();
mediaRouter.use(requireAuth);

mediaRouter.post('/', upload.single('file'), (req: Request, res: Response) => {
  const f = req.file;
  if (!f) { res.status(400).json({ error: 'Fayl yuborilmadi' }); return; }
  res.status(201).json({
    url: `/api/media/${f.filename}`,
    mime: f.mimetype,
    size: f.size,
    name: f.originalname,
  });
});

mediaRouter.get('/:name', (req: Request, res: Response) => {
  const full = safeMediaPath(req.params.name);
  if (!full || !fs.existsSync(full)) { res.status(404).json({ error: 'Topilmadi' }); return; }
  res.sendFile(full);
});
