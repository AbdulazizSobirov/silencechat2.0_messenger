import { crossfade } from 'svelte/transition';
import { quintOut } from 'svelte/easing';

const reduce =
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Imzo animatsiya: bubble <-> chat hero (shared-element) o'tish.
// Bir element (key) yo'qolib (send), boshqasi (xuddi shu key) paydo bo'lsa (receive),
// crossfade ularni bir-biriga "morph" qiladi.
export const [send, receive] = crossfade({
  duration: reduce ? 0 : 420,
  easing: quintOut,
  fallback(node) {
    return {
      duration: reduce ? 0 : 260,
      easing: quintOut,
      css: (t: number) => `transform: scale(${0.82 + 0.18 * t}); opacity: ${t};`,
    };
  },
});
