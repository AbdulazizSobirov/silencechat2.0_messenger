import { Router } from 'express';
import type { Request, Response } from 'express';
import { requireAuth } from '../auth/middleware.js';
import { addContactByUsername, listContacts, ContactError } from '../services/contacts.js';
import { addContactSchema } from '../validation/schemas.js';

export const contactsRouter = Router();
contactsRouter.use(requireAuth);

contactsRouter.get('/', (req: Request, res: Response) => res.json({ contacts: listContacts(req.user!.uid) }));

contactsRouter.post('/', (req: Request, res: Response) => {
  const parsed = addContactSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Notogri malumot' }); return; }
  try {
    res.status(201).json({ contact: addContactByUsername(req.user!.uid, parsed.data.username) });
  } catch (e) {
    if (e instanceof ContactError) { res.status(e.status).json({ error: e.message }); return; }
    throw e;
  }
});
