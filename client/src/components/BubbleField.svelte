<script lang="ts">
  import Bubble from './Bubble.svelte';
  import type { ConversationListItem } from '../lib/types';
  export let conversations: ConversationListItem[] = [];
  export let onOpen: (c: ConversationListItem) => void;
</script>
{#if conversations.length === 0}
  <div class="empty">
    <div class="orb"></div>
    <p>Hali suhbat yo‘q.</p>
    <p class="hint">Pastdagi <b>+</b> tugmasi bilan kontakt qo‘shing yoki guruh yarating.</p>
  </div>
{:else}
  <div class="field">
    {#each conversations as conv (conv.id)}<Bubble {conv} on:click={() => onOpen(conv)} />{/each}
  </div>
{/if}
<style>
  .field { display: flex; flex-wrap: wrap; gap: 16px 8px; justify-content: center; align-content: flex-start; padding: 20px 8px 90px; }
  .empty { text-align: center; color: var(--muted); padding: 60px 20px; display: grid; justify-items: center; gap: 10px; }
  .empty p { margin: 0; } .hint { font-size: 0.85rem; }
  .orb { width: 72px; height: 72px; border: var(--border); border-radius: 50%; margin-bottom: 8px; background: var(--accent-2); box-shadow: var(--shadow-bubble); animation: breathe 2.4s ease-in-out infinite; }
  @keyframes breathe { 0%,100%{ transform: translate(0,0) } 50%{ transform: translate(-3px,-3px) } }
</style>
