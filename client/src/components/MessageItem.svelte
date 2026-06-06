<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import type { ChatMessage } from '../lib/types';
  import { chat } from '../lib/chat';
  export let msg: ChatMessage;
  export let meId: number;
  export let isGroup = false;
  const dispatch = createEventDispatcher();
  let open = false;
  const QUICK = ['❤️', '👍', '😂', '🔥', '👏'];

  $: mine = !!msg.clientId || msg.senderId === meId;
  $: time = new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const fmtSize = (n: number) => n < 1024 ? `${n} B` : n < 1048576 ? `${(n/1024).toFixed(0)} KB` : `${(n/1048576).toFixed(1)} MB`;
  const snippet = (m: { type: string; content: string }) => m.type === 'image' ? '🖼 Rasm' : m.type === 'file' ? '📎 Fayl' : m.type === 'sticker' ? (m.content || '🙂') : m.content;
  function copy() { navigator.clipboard?.writeText(msg.content); open = false; }
  function react(e: string) { chat.react(msg, e); open = false; }
</script>

<div class="row" class:mine>
  <div class="stack">
    {#if open}
      <div class="bar">
        {#each QUICK as e}<button class="rx" on:click|stopPropagation={() => react(e)}>{e}</button>{/each}
        <span class="sep"></span>
        <button class="act" on:click|stopPropagation={() => { chat.setReply(msg); open = false; }} title="Javob">↩</button>
        <button class="act" on:click|stopPropagation={() => { dispatch('forward', msg); open = false; }} title="Yo‘naltirish">⤳</button>
        {#if msg.type === 'text'}<button class="act" on:click|stopPropagation={copy} title="Nusxa">⧉</button>{/if}
        {#if mine && msg.type === 'text'}<button class="act" on:click|stopPropagation={() => { chat.startEdit(msg); open = false; }} title="Tahrirlash">✎</button>{/if}
        {#if mine}<button class="act del" on:click|stopPropagation={() => { chat.deleteMessage(msg); open = false; }} title="O‘chirish">🗑</button>{/if}
      </div>
    {/if}

    {#if msg.type === 'sticker'}
      <div class="sticker" on:click={() => (open = !open)} role="button" tabindex="0">{msg.content}</div>
    {:else}
      <div class="msg" class:mine on:click={() => (open = !open)} role="button" tabindex="0">
        {#if isGroup && !mine}<span class="sender">{msg.senderName}</span>{/if}
        {#if msg.forwarded}<span class="fwd">⤳ yo‘naltirilgan</span>{/if}
        {#if msg.replyTo}<div class="reply"><b>{msg.replyTo.senderName}</b><span>{snippet(msg.replyTo)}</span></div>{/if}

        {#if msg.type === 'image' && msg.media}
          <img class="image" src={msg.media.url} alt="rasm" loading="lazy" />
          {#if msg.content}<span class="text">{msg.content}</span>{/if}
        {:else if msg.type === 'file' && msg.media}
          <a class="file" href={msg.media.url} target="_blank" rel="noopener" download={msg.media.name ?? ''} on:click|stopPropagation>
            <span class="ico">📎</span><span class="fmeta"><b>{msg.media.name ?? 'Fayl'}</b><span>{fmtSize(msg.media.size)}</span></span>
          </a>
        {:else}
          <span class="text">{msg.content}</span>
        {/if}

        <span class="meta">
          {#if msg.editedAt}<span class="edited">tahrirlandi</span>{/if}
          {time}
          {#if mine}
            {#if msg.status === 'sending'}<span class="tick">·</span>
            {:else if msg.status === 'failed'}· <button class="retry" on:click|stopPropagation={() => msg.clientId && chat.retry(msg.clientId)}>qayta</button>
            {:else if msg.receipt === 'read'}<span class="tick read">✓✓</span>
            {:else if msg.receipt === 'delivered'}<span class="tick">✓✓</span>
            {:else}<span class="tick">✓</span>{/if}
          {/if}
        </span>
      </div>
    {/if}

    {#if msg.reactions && msg.reactions.length}
      <div class="chips" class:mine>
        {#each msg.reactions as r (r.emoji)}
          <button class="chip" class:on={r.mine} on:click={() => chat.react(msg, r.emoji)}>{r.emoji} {r.count}</button>
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .row { display: flex; margin: 6px 0; }
  .row.mine { justify-content: flex-end; }
  .stack { display: flex; flex-direction: column; max-width: 80%; }
  .row.mine .stack { align-items: flex-end; }
  .msg { position: relative; padding: 9px 12px; border: var(--border); border-radius: var(--radius); background: var(--surface); box-shadow: var(--shadow-soft); word-break: break-word; cursor: pointer; }
  .msg.mine { background: var(--accent); color: #141414; }
  .sender { display: block; font-size: 0.74rem; font-weight: 700; color: var(--accent-4); margin-bottom: 2px; }
  .fwd { display: block; font-size: 0.7rem; opacity: 0.7; font-weight: 700; margin-bottom: 2px; }
  .reply { border-left: var(--border); padding: 2px 8px; margin-bottom: 5px; font-size: 0.8rem; display: flex; flex-direction: column; }
  .reply span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 200px; }
  .text { display: block; white-space: pre-wrap; }
  .image { display: block; max-width: min(240px, 60vw); width: 100%; border: var(--border); border-radius: var(--radius); }
  .file { display: flex; align-items: center; gap: 10px; color: inherit; text-decoration: none; }
  .file .ico { font-size: 1.5rem; }
  .fmeta { display: flex; flex-direction: column; } .fmeta span { font-size: 0.72rem; opacity: 0.8; }
  .meta { display: flex; gap: 5px; align-items: center; justify-content: flex-end; margin-top: 3px; font-size: 0.68rem; opacity: 0.85; }
  .edited { font-style: italic; }
  .tick { letter-spacing: -1px; font-weight: 700; } .tick.read { color: #0a6; }
  .msg.mine .tick.read { color: #0a3; }
  .retry { border: none; background: none; color: inherit; text-decoration: underline; cursor: pointer; font: inherit; padding: 0; font-weight: 700; }
  .sticker { font-size: 4rem; line-height: 1; padding: 2px; cursor: pointer; }
  .bar { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 5px; background: var(--surface); border: var(--border); border-radius: var(--radius); box-shadow: var(--shadow-soft); padding: 4px; }
  .rx { border: none; background: transparent; font-size: 1.1rem; cursor: pointer; padding: 2px 4px; border-radius: 6px; }
  .rx:hover { background: color-mix(in srgb, var(--text) 8%, transparent); }
  .sep { width: 2px; background: var(--ink); margin: 2px; }
  .act { border: none; background: transparent; cursor: pointer; font-size: 0.95rem; padding: 3px 6px; border-radius: 6px; color: var(--text); }
  .act:hover { background: color-mix(in srgb, var(--text) 8%, transparent); }
  .act.del:hover { background: var(--accent-5); color: #fff; }
  .chips { display: flex; gap: 4px; margin-top: 4px; flex-wrap: wrap; }
  .chip { border: var(--border); background: var(--surface); border-radius: var(--radius-pill); padding: 1px 8px; font-size: 0.78rem; font-weight: 700; cursor: pointer; box-shadow: 2px 2px 0 0 var(--ink); }
  .chip.on { background: var(--accent-3); color: #141414; }
</style>
