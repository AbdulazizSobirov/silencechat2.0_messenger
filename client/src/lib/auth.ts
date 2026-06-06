import { writable } from 'svelte/store';
import { api } from './api';
import type { User } from './types';

interface AuthState { user: User | null; loading: boolean; }

function createAuth() {
  const { subscribe, set, update } = writable<AuthState>({ user: null, loading: true });
  return {
    subscribe,
    async init() {
      try { const { user } = await api<{ user: User }>('/api/auth/me'); update((s) => ({ ...s, user, loading: false })); }
      catch { update((s) => ({ ...s, user: null, loading: false })); }
    },
    async register(input: { username: string; password: string; displayName: string }) {
      const { user } = await api<{ user: User }>('/api/auth/register', { method: 'POST', body: input, retryOnAuth: false });
      update((s) => ({ ...s, user })); return user;
    },
    async login(input: { username: string; password: string }) {
      const { user } = await api<{ user: User }>('/api/auth/login', { method: 'POST', body: input, retryOnAuth: false });
      update((s) => ({ ...s, user })); return user;
    },
    async logout() {
      try { await api('/api/auth/logout', { method: 'POST', retryOnAuth: false }); }
      finally { set({ user: null, loading: false }); }
    },
    async updateProfile(fields: { displayName?: string; bio?: string; avatarPath?: string | null }) {
      const { user } = await api<{ user: User }>('/api/auth/me', { method: 'PATCH', body: fields });
      update((s) => ({ ...s, user }));
      return user;
    },
  };
}
export const auth = createAuth();
