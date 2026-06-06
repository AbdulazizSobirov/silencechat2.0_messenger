<script lang="ts">
  import { chat } from '../lib/chat';
  import { initials } from '../lib/accent';
  import type { ChatMessage, ConversationListItem } from '../lib/types';
  export let conversations: ConversationListItem[] = [];
  export let message: ChatMessage;
  export let onClose: () => void;
  let busy = false;
  async function pick(c: ConversationListItem) { busy = true; await chat.forwardMessage(message, c.id); busy = false; onClose(); }
  const nameOf = (c: ConversationListItem) => c.type === 'group' ? (c.title ?? 'Guruh') : (c.peer?.displayName ?? 'Suhbat');
</script>
<div class="backdrop" on:click={onClose} role="presentation">
  <div class="sheet" on:click|stopPropagation role="dialog">
    <div class="bar"></div>
    <h3>Yo‘naltirish</h3>
    <div class="list">
      {#each conversations as c (c.id)}
        <button class="row" on:click={() => pick(c)} disabled={busy}>
          <span class="ava" style="--c:{c.accent ?? 'var(--accent-1)'}">{initials(nameOf(c))}</span>
          <span class="nm">{nameOf(c)}</span><span class="go">→</span>
        </button>
      {/each}
    </div>
    <button class="close" on:click={onClose}>Bekor</button>
  </div>
</div>
<style>
  .backdrop { position: fixed; inset: 0; z-index: 50; background: rgba(0,0,0,.5); display: flex; align-items: flex-end; justify-content: center; }
  .sheet { background: var(--surface); width: min(520px,100%); border: var(--border); border-bottom: none; border-radius: var(--radius) var(--radius) 0 0; padding: 10px 16px 20px; max-height: 75vh; overflow-y: auto; box-shadow: var(--shadow-bubble); }
  .bar { width: 46px; height: 5px; border-radius: var(--radius-pill); background: var(--ink); margin: 4px auto 12px; }
  h3 { margin-bottom: 10px; }
  .list { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
  .row { display: flex; align-items: center; gap: 12px; border: var(--border); background: var(--surface); cursor: pointer; padding: 8px; border-radius: var(--radius); color: var(--text); box-shadow: var(--shadow-soft); }
  .row:active { transform: translate(2px,2px); box-shadow: none; }
  .ava { width: 40px; height: 40px; border: var(--border); border-radius: 50%; display: grid; place-content: center; color: #fff; font-weight: 700; font-family: var(--font-head); background: var(--c); }
  .nm { font-weight: 700; flex: 1; text-align: left; } .go { font-weight: 700; }
  .close { width: 100%; margin-top: 14px; border: var(--border); background: var(--surface); color: var(--text); padding: 12px; border-radius: var(--radius); cursor: pointer; font-weight: 700; box-shadow: var(--shadow-soft); }
</style>
