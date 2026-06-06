import { writable } from 'svelte/store';
export type Theme = 'system' | 'light' | 'dark';
const KEY = 'sc-theme';

function read(): Theme {
  try { return (localStorage.getItem(KEY) as Theme) || 'system'; } catch { return 'system'; }
}
export const theme = writable<Theme>(read());

export function setTheme(t: Theme) { theme.set(t); }

if (typeof document !== 'undefined') {
  theme.subscribe((t) => {
    const el = document.documentElement;
    if (t === 'system') el.removeAttribute('data-theme'); else el.setAttribute('data-theme', t);
    try { localStorage.setItem(KEY, t); } catch { /* */ }
  });
}
