import { z } from 'zod';

export const registerSchema = z.object({
  username: z.string().trim().min(3, 'Username kamida 3 ta belgi').max(32, 'Username 32 belgidan oshmasin')
    .regex(/^[a-zA-Z0-9_]+$/, 'Faqat harf, raqam va pastki chiziq (_)'),
  password: z.string().min(6, 'Parol kamida 6 ta belgi').max(128, 'Parol juda uzun'),
  displayName: z.string().trim().min(1, 'Ism bosh bolmasin').max(64, 'Ism juda uzun'),
});
export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username kiriting'),
  password: z.string().min(1, 'Parol kiriting'),
});
export const addContactSchema = z.object({ username: z.string().trim().min(1, 'Username kiriting') });
export const directConversationSchema = z.object({ peerId: z.number().int().positive() });

export const groupConversationSchema = z.object({
  title: z.string().trim().min(1, 'Guruh nomi kerak').max(64, 'Nom juda uzun'),
  memberIds: z.array(z.number().int().positive()).min(1, 'Kamida 1 a\u2018zo').max(200),
});
export const addMemberSchema = z.object({ userId: z.number().int().positive() });

const mediaSchema = z.object({
  url: z.string().min(1), mime: z.string().min(1), size: z.number().int().nonnegative(),
  name: z.string().max(255).optional(),
}).optional();

export const sendMessageSchema = z.object({
  conversationId: z.number().int().positive(),
  clientId: z.string().min(1).max(64),
  content: z.string().trim().max(4000, 'Xabar juda uzun').default(''),
  type: z.enum(['text', 'image', 'file', 'sticker']).default('text'),
  media: mediaSchema,
  replyToId: z.number().int().positive().optional(),
  forwardedFromId: z.number().int().positive().optional(),
}).refine((d) => d.type !== 'text' || d.content.trim().length > 0, { message: 'Bosh xabar' });

export const typingSchema = z.object({ conversationId: z.number().int().positive() });
export const deliveredSchema = z.object({ messageId: z.number().int().positive() });
export const readSchema = z.object({ conversationId: z.number().int().positive(), uptoSeq: z.number().int().nonnegative() });
export const syncSchema = z.object({ conversationId: z.number().int().positive(), afterSeq: z.number().int().nonnegative() });

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1, 'Ism bosh bolmasin').max(64).optional(),
  bio: z.string().trim().max(300, 'Bio juda uzun').optional(),
  avatarPath: z.string().max(300).nullable().optional(),
}).refine((d) => d.displayName !== undefined || d.bio !== undefined || d.avatarPath !== undefined, { message: 'Ozgartirish yoq' });

export const editMessageSchema = z.object({ messageId: z.number().int().positive(), content: z.string().trim().min(1, 'Bosh xabar').max(4000) });
export const deleteMessageSchema = z.object({ messageId: z.number().int().positive() });
export const reactSchema = z.object({ messageId: z.number().int().positive(), emoji: z.string().min(1).max(16) });
