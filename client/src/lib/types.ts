export interface User { id: number; username: string; displayName: string; bio: string; avatarPath: string | null; createdAt: string; }
export interface Contact { id: number; username: string; displayName: string; avatarPath: string | null; }
export interface Peer { id: number; username: string; displayName: string; avatarPath: string | null; online?: boolean; lastSeen?: string | null; }
export interface Member { id: number; username: string; displayName: string; role: string; online: boolean; }

export type Receipt = 'sent' | 'delivered' | 'read';
export type MsgType = 'text' | 'image' | 'file' | 'sticker';

export interface Media { url: string; mime: string; size: number; name: string | null; }
export interface ReplyInfo { id: number; senderId: number; senderName: string; type: string; content: string; }
export interface Reaction { emoji: string; count: number; mine: boolean; }

export interface ConversationListItem {
  id: number; type: 'direct' | 'group'; accent: string | null;
  peer: Peer | null; title: string | null; memberCount: number; unread: number;
  lastMessage: { content: string; type: string; createdAt: string; senderId: number } | null;
}

export interface ServerMessage {
  id: number; conversationId: number; senderId: number; senderName: string;
  type: MsgType; content: string; serverSeq: number; createdAt: string;
  receipt?: Receipt; media?: Media | null; replyTo?: ReplyInfo | null; forwarded?: boolean;
  editedAt?: string | null; reactions?: Reaction[];
}

export type SendStatus = 'sending' | 'sent' | 'failed';
export interface ChatMessage {
  id?: number; clientId?: string;
  conversationId: number; senderId: number; senderName?: string;
  type: MsgType; content: string; serverSeq?: number; createdAt: string;
  status: SendStatus; receipt?: Receipt; media?: Media | null; replyTo?: ReplyInfo | null; forwarded?: boolean;
  editedAt?: string | null; reactions?: Reaction[];
}

export interface PresencePayload { userId: number; online: boolean; lastSeen: string | null; }
export interface TypingPayload { conversationId: number; userId: number; username: string; isTyping: boolean; }
export interface StatusPayload { conversationId: number; messageId?: number; state: 'delivered' | 'read'; uptoSeq?: number; byUserId: number; }
export interface DeletedPayload { conversationId: number; messageId: number; }
export interface ReactionPayload { conversationId: number; messageId: number; counts: { emoji: string; count: number }[]; }
