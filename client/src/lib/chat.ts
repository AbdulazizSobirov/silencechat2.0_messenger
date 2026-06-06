import { writable, get } from 'svelte/store';
import { api, uploadFile } from './api';
import { auth } from './auth';
import {
  connectSocket, disconnectSocket, onNewMessage, onPresence, onTyping, onStatus, onReconnect,
  onMessageUpdated, onMessageDeleted, onReaction,
  joinConversation, sendMessageSocket, emitDelivered, emitRead, syncConversation,
  editMessageSocket, deleteMessageSocket, reactMessageSocket, type SendPayload,
} from './socket';
import type {
  ChatMessage, Contact, ConversationListItem, Peer, ServerMessage, Media, MsgType, ReplyInfo,
  PresencePayload, TypingPayload, StatusPayload, DeletedPayload, ReactionPayload, Reaction,
} from './types';

interface ChatState {
  conversations: ConversationListItem[]; contacts: Contact[];
  activeId: number | null; activeType: 'direct' | 'group'; activeTitle: string;
  activePeer: Peer | null; activeAccent: string | null; activeMemberCount: number;
  messages: ChatMessage[]; replyingTo: ChatMessage | null; editing: ChatMessage | null;
  peerTyping: boolean; typingName: string;
  loadingConversations: boolean; loadingMessages: boolean; error: string | null;
}

const initial: ChatState = {
  conversations: [], contacts: [], activeId: null, activeType: 'direct', activeTitle: '',
  activePeer: null, activeAccent: null, activeMemberCount: 0,
  messages: [], replyingTo: null, editing: null, peerTyping: false, typingName: '',
  loadingConversations: false, loadingMessages: false, error: null,
};

const sortMessages = (l: ChatMessage[]) => [...l].sort((a, b) => (a.serverSeq ?? Infinity) - (b.serverSeq ?? Infinity));
const meId = () => get(auth).user?.id ?? -1;
const meName = () => get(auth).user?.displayName ?? '';

function createChat() {
  const { subscribe, update, set } = writable<ChatState>({ ...initial });
  const unsubs: Array<() => void> = [];
  let typingTimer: ReturnType<typeof setTimeout> | null = null;

  const maxSeqInView = (msgs: ChatMessage[]) => msgs.reduce((mx, m) => (m.serverSeq && m.serverSeq > mx ? m.serverSeq : mx), 0);

  function bump(list: ConversationListItem[], convId: number, last: ConversationListItem['lastMessage'], incUnread: boolean) {
    const idx = list.findIndex((c) => c.id === convId);
    if (idx === -1) return list;
    const cur = list[idx];
    const updated = { ...cur, lastMessage: last, unread: incUnread ? cur.unread + 1 : cur.unread };
    return [updated, ...list.filter((_, i) => i !== idx)];
  }
  const fromServer = (m: ServerMessage): ChatMessage => ({
    id: m.id, conversationId: m.conversationId, senderId: m.senderId, senderName: m.senderName,
    type: m.type, content: m.content, serverSeq: m.serverSeq, createdAt: m.createdAt, status: 'sent',
    media: m.media ?? null, replyTo: m.replyTo ?? null, forwarded: m.forwarded,
    editedAt: m.editedAt ?? null, reactions: m.reactions ?? [],
    receipt: m.senderId === meId() ? (m.receipt ?? 'sent') : undefined,
  });

  function applyUpdated(m: ServerMessage) {
    update((st) => ({ ...st, messages: st.messages.map((x) =>
      x.id === m.id ? { ...x, content: m.content, type: m.type, editedAt: m.editedAt ?? null } : x) }));
  }
  function applyDeleted(p: DeletedPayload) {
    update((st) => (st.activeId === p.conversationId
      ? { ...st, messages: st.messages.filter((x) => x.id !== p.messageId) } : st));
  }
  function applyReaction(p: ReactionPayload) {
    update((st) => {
      if (st.activeId !== p.conversationId) return st;
      return { ...st, messages: st.messages.map((x) => {
        if (x.id !== p.messageId) return x;
        const mineSet = new Set((x.reactions ?? []).filter((r) => r.mine).map((r) => r.emoji));
        const reactions: Reaction[] = p.counts.map((c) => ({ emoji: c.emoji, count: c.count, mine: mineSet.has(c.emoji) }));
        return { ...x, reactions };
      }) };
    });
  }

  function applyIncoming(m: ServerMessage) {
    const s = get({ subscribe });
    const isActive = s.activeId === m.conversationId;
    const mine = m.senderId === meId();
    if (!mine) emitDelivered(m.id);
    update((st) => {
      let messages = st.messages;
      if (isActive && !messages.some((x) => x.id === m.id)) messages = sortMessages([...messages, fromServer(m)]);
      const preview = previewText(m.type, m.content);
      const conversations = bump(st.conversations, m.conversationId,
        { content: preview, type: m.type, createdAt: m.createdAt, senderId: m.senderId }, !mine && !isActive);
      return { ...st, messages, conversations };
    });
    if (isActive && !mine) emitRead(m.conversationId, m.serverSeq);
  }
  function previewText(type: MsgType, content: string): string {
    if (type === 'image') return '🖼 Rasm';
    if (type === 'file') return '📎 Fayl';
    if (type === 'sticker') return content || '🙂 Stiker';
    return content;
  }

  function applyPresence(p: PresencePayload) {
    update((st) => ({
      ...st,
      conversations: st.conversations.map((c) => c.peer && c.peer.id === p.userId
        ? { ...c, peer: { ...c.peer, online: p.online, lastSeen: p.lastSeen ?? c.peer.lastSeen } } : c),
      activePeer: st.activePeer && st.activePeer.id === p.userId
        ? { ...st.activePeer, online: p.online, lastSeen: p.lastSeen ?? st.activePeer.lastSeen } : st.activePeer,
    }));
  }
  function applyTyping(p: TypingPayload) {
    const s = get({ subscribe });
    if (s.activeId !== p.conversationId || p.userId === meId()) return;
    if (typingTimer) clearTimeout(typingTimer);
    update((st) => ({ ...st, peerTyping: p.isTyping, typingName: p.username }));
    if (p.isTyping) typingTimer = setTimeout(() => update((st) => ({ ...st, peerTyping: false })), 4500);
  }
  function applyStatus(p: StatusPayload) {
    update((st) => {
      if (st.activeId !== p.conversationId) return st;
      const messages = st.messages.map((m) => {
        const isMine = m.senderId === meId() || !!m.clientId;
        if (!isMine) return m;
        if (p.state === 'read' && p.uptoSeq != null && (m.serverSeq ?? Infinity) <= p.uptoSeq) return { ...m, receipt: 'read' as const };
        if (p.state === 'delivered' && p.messageId != null && m.id === p.messageId && m.receipt !== 'read') return { ...m, receipt: 'delivered' as const };
        return m;
      });
      return { ...st, messages };
    });
  }
  async function reloadActive() {
    const s = get({ subscribe });
    if (s.activeId == null) return;
    const missed = await syncConversation(s.activeId, maxSeqInView(s.messages));
    if (missed.length) {
      update((st) => {
        if (st.activeId !== s.activeId) return st;
        const have = new Set(st.messages.map((m) => m.id));
        return { ...st, messages: sortMessages([...st.messages, ...missed.filter((m) => !have.has(m.id)).map(fromServer)]) };
      });
      const last = maxSeqInView(get({ subscribe }).messages);
      if (last) emitRead(s.activeId, last);
    }
  }

  async function doSend(payload: Omit<SendPayload, 'clientId'>, optimistic: ChatMessage) {
    update((st) => ({ ...st, messages: [...st.messages, optimistic] }));
    const ack = await sendMessageSocket({ ...payload, clientId: optimistic.clientId! });
    update((st) => {
      const messages = st.messages.map((m) => {
        if (m.clientId !== optimistic.clientId) return m;
        if (ack.ok && ack.message) return { ...fromServer(ack.message), clientId: m.clientId, status: 'sent' as const };
        return { ...m, status: 'failed' as const };
      });
      let conversations = st.conversations;
      if (ack.ok && ack.message) conversations = bump(st.conversations, payload.conversationId,
        { content: previewText(ack.message.type, ack.message.content), type: ack.message.type, createdAt: ack.message.createdAt, senderId: ack.message.senderId }, false);
      return { ...st, messages: sortMessages(messages), conversations };
    });
  }

  return {
    subscribe,
    async init() {
      connectSocket();
      unsubs.forEach((u) => u()); unsubs.length = 0;
      unsubs.push(onNewMessage(applyIncoming), onPresence(applyPresence), onTyping(applyTyping),
        onStatus(applyStatus), onMessageUpdated(applyUpdated), onMessageDeleted(applyDeleted),
        onReaction(applyReaction), onReconnect(() => { this.loadConversations(); reloadActive(); }));
      await this.loadConversations();
      await this.loadContacts();
    },
    teardown() { unsubs.forEach((u) => u()); unsubs.length = 0; if (typingTimer) clearTimeout(typingTimer); disconnectSocket(); set({ ...initial }); },

    async loadConversations() {
      update((s) => ({ ...s, loadingConversations: true }));
      try { const { conversations } = await api<{ conversations: ConversationListItem[] }>('/api/conversations');
        update((s) => ({ ...s, conversations, loadingConversations: false }));
      } catch (e: any) { update((s) => ({ ...s, loadingConversations: false, error: e.message })); }
    },
    async loadContacts() {
      try { const { contacts } = await api<{ contacts: Contact[] }>('/api/contacts'); update((s) => ({ ...s, contacts })); } catch { /* */ }
    },
    async searchUsers(q: string): Promise<Peer[]> {
      if (!q.trim()) return [];
      try { const { users } = await api<{ users: Peer[] }>(`/api/users/search?q=${encodeURIComponent(q.trim())}`); return users; }
      catch { return []; }
    },
    async addContact(username: string): Promise<Contact> {
      const { contact } = await api<{ contact: Contact }>('/api/contacts', { method: 'POST', body: { username } });
      await this.loadContacts(); return contact;
    },
    async createGroup(title: string, memberIds: number[]) {
      const { conversation } = await api<{ conversation: ConversationListItem }>('/api/conversations/group', { method: 'POST', body: { title, memberIds } });
      await this.loadConversations();
      await this.enterItem(conversation);
    },
    async openDirect(peer: Peer) {
      const { conversation } = await api<{ conversation: { id: number; accent: string | null } }>('/api/conversations/direct', { method: 'POST', body: { peerId: peer.id } });
      await this.loadConversations();
      await this.enter(conversation.id, { type: 'direct', title: peer.displayName, peer, accent: conversation.accent, memberCount: 2 });
    },
    async openConversation(item: ConversationListItem) { await this.enterItem(item); },
    async enterItem(item: ConversationListItem) {
      await this.enter(item.id, { type: item.type, title: item.type === 'group' ? (item.title ?? 'Guruh') : (item.peer?.displayName ?? 'Suhbat'), peer: item.peer, accent: item.accent, memberCount: item.memberCount });
    },
    async enter(conversationId: number, meta: { type: 'direct' | 'group'; title: string; peer: Peer | null; accent: string | null; memberCount: number }) {
      update((s) => ({ ...s, activeId: conversationId, activeType: meta.type, activeTitle: meta.title, activePeer: meta.peer, activeAccent: meta.accent, activeMemberCount: meta.memberCount, messages: [], replyingTo: null, peerTyping: false, loadingMessages: true }));
      joinConversation(conversationId);
      try {
        const { messages } = await api<{ messages: ServerMessage[] }>(`/api/conversations/${conversationId}/messages`);
        const mapped = messages.map(fromServer);
        update((s) => (s.activeId === conversationId ? { ...s, messages: sortMessages(mapped), loadingMessages: false } : s));
        const top = maxSeqInView(mapped);
        if (top) emitRead(conversationId, top);
        update((s) => ({ ...s, conversations: s.conversations.map((c) => c.id === conversationId ? { ...c, unread: 0 } : c) }));
      } catch (e: any) { update((s) => ({ ...s, loadingMessages: false, error: e.message })); }
    },
    close() { update((s) => ({ ...s, activeId: null, activePeer: null, activeAccent: null, messages: [], replyingTo: null, peerTyping: false })); },

    setReply(msg: ChatMessage | null) { update((s) => ({ ...s, replyingTo: msg, editing: null })); },
    startEdit(msg: ChatMessage) { update((s) => ({ ...s, editing: msg, replyingTo: null })); },
    cancelEdit() { update((s) => ({ ...s, editing: null })); },

    async submitEdit(content: string) {
      const s = get({ subscribe }); const ed = s.editing;
      if (!ed?.id || !content.trim()) return;
      update((st) => ({ ...st, editing: null,
        messages: st.messages.map((m) => m.id === ed.id ? { ...m, content: content.trim(), editedAt: new Date().toISOString() } : m) }));
      await editMessageSocket(ed.id, content.trim());
    },

    async deleteMessage(msg: ChatMessage) {
      if (!msg.id) {
        update((st) => ({ ...st, messages: st.messages.filter((m) => m.clientId !== msg.clientId) }));
        return;
      }
      update((st) => ({ ...st, messages: st.messages.filter((m) => m.id !== msg.id) }));
      await deleteMessageSocket(msg.id);
    },

    async react(msg: ChatMessage, emoji: string) {
      if (!msg.id) return;
      // optimistik almashtirish
      update((st) => ({ ...st, messages: st.messages.map((m) => {
        if (m.id !== msg.id) return m;
        const list = [...(m.reactions ?? [])];
        const i = list.findIndex((r) => r.emoji === emoji);
        if (i === -1) list.push({ emoji, count: 1, mine: true });
        else if (list[i].mine) { list[i] = { ...list[i], count: list[i].count - 1, mine: false }; if (list[i].count <= 0) list.splice(i, 1); }
        else list[i] = { ...list[i], count: list[i].count + 1, mine: true };
        return { ...m, reactions: list };
      }) }));
      const ack = await reactMessageSocket(msg.id, emoji);
      if (ack.ok && ack.counts) {
        update((st) => ({ ...st, messages: st.messages.map((m) => {
          if (m.id !== msg.id) return m;
          const mineSet = new Set((m.reactions ?? []).filter((r) => r.mine).map((r) => r.emoji));
          return { ...m, reactions: ack.counts!.map((c) => ({ emoji: c.emoji, count: c.count, mine: mineSet.has(c.emoji) })) };
        }) }));
      }
    },

    newClientId: () => `c_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,

    async sendMessage(content: string) {
      const s = get({ subscribe }); const convId = s.activeId;
      if (!convId || !content.trim()) return;
      const reply = s.replyingTo;
      const replyInfo: ReplyInfo | null = reply ? { id: reply.id!, senderId: reply.senderId, senderName: reply.senderName ?? '', type: reply.type, content: reply.content } : null;
      const clientId = this.newClientId();
      const optimistic: ChatMessage = { clientId, conversationId: convId, senderId: meId(), senderName: meName(), type: 'text', content: content.trim(), createdAt: new Date().toISOString(), status: 'sending', receipt: 'sent', replyTo: replyInfo };
      update((st) => ({ ...st, replyingTo: null }));
      await doSend({ conversationId: convId, content: content.trim(), type: 'text', replyToId: reply?.id }, optimistic);
    },

    async sendSticker(emoji: string) {
      const s = get({ subscribe }); const convId = s.activeId; if (!convId) return;
      const clientId = this.newClientId();
      const optimistic: ChatMessage = { clientId, conversationId: convId, senderId: meId(), senderName: meName(), type: 'sticker', content: emoji, createdAt: new Date().toISOString(), status: 'sending', receipt: 'sent' };
      await doSend({ conversationId: convId, content: emoji, type: 'sticker' }, optimistic);
    },

    async sendFile(file: File) {
      const s = get({ subscribe }); const convId = s.activeId; if (!convId) return;
      const isImage = file.type.startsWith('image/');
      const type: MsgType = isImage ? 'image' : 'file';
      const clientId = this.newClientId();
      const localUrl = URL.createObjectURL(file);
      const optimistic: ChatMessage = { clientId, conversationId: convId, senderId: meId(), senderName: meName(), type, content: '', createdAt: new Date().toISOString(), status: 'sending', receipt: 'sent', media: { url: localUrl, mime: file.type, size: file.size, name: file.name } };
      update((st) => ({ ...st, messages: [...st.messages, optimistic] }));
      try {
        const up = await uploadFile(file);
        const media: Media = { url: up.url, mime: up.mime, size: up.size, name: up.name };
        const ack = await sendMessageSocket({ conversationId: convId, clientId, content: '', type, media });
        update((st) => ({ ...st, messages: st.messages.map((m) => {
          if (m.clientId !== clientId) return m;
          if (ack.ok && ack.message) return { ...fromServer(ack.message), clientId, status: 'sent' as const };
          return { ...m, status: 'failed' as const };
        }) }));
        if (ack.ok && ack.message) update((st) => ({ ...st, conversations: bump(st.conversations, convId, { content: previewText(type, ''), type, createdAt: ack.message!.createdAt, senderId: meId() }, false) }));
      } catch {
        update((st) => ({ ...st, messages: st.messages.map((m) => m.clientId === clientId ? { ...m, status: 'failed' } : m) }));
      }
    },

    async forwardMessage(msg: ChatMessage, targetConversationId: number) {
      const clientId = this.newClientId();
      const payload: Omit<SendPayload, 'clientId'> = {
        conversationId: targetConversationId, content: msg.content, type: msg.type,
        media: msg.media ?? null, forwardedFromId: msg.id,
      };
      const ack = await sendMessageSocket({ ...payload, clientId });
      await this.loadConversations();
      if (get({ subscribe }).activeId === targetConversationId && ack.ok && ack.message) {
        update((st) => ({ ...st, messages: sortMessages([...st.messages, fromServer(ack.message!)]) }));
      }
      return ack.ok;
    },

    async retry(clientId: string) {
      const s = get({ subscribe }); const msg = s.messages.find((m) => m.clientId === clientId);
      if (!msg || !s.activeId) return;
      update((st) => ({ ...st, messages: st.messages.map((m) => m.clientId === clientId ? { ...m, status: 'sending' } : m) }));
      const ack = await sendMessageSocket({ conversationId: s.activeId, clientId, content: msg.content, type: msg.type, media: msg.media ?? null, replyToId: msg.replyTo?.id });
      update((st) => ({ ...st, messages: st.messages.map((m) => {
        if (m.clientId !== clientId) return m;
        if (ack.ok && ack.message) return { ...fromServer(ack.message), clientId, status: 'sent' as const };
        return { ...m, status: 'failed' as const };
      }) }));
    },
  };
}
export const chat = createChat();
