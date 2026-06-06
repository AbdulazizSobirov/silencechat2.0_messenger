<script lang="ts">
  import { afterUpdate, tick, onDestroy } from 'svelte';
  import { send, receive } from '../lib/transition';
  import { chat } from '../lib/chat';
  import { auth } from '../lib/auth';
  import { initials } from '../lib/accent';
  import { emitTyping } from '../lib/socket';
  import MessageItem from './MessageItem.svelte';
  import StickerPicker from './StickerPicker.svelte';
  import ForwardModal from './ForwardModal.svelte';
  import type { ChatMessage } from '../lib/types';

  export let conversationId: number;
  let draft = '';
  let scroller: HTMLDivElement;
  let fileInput: HTMLInputElement;
  let lastCount = 0;
  let typingSent = false;
  let typingTimer: ReturnType<typeof setTimeout> | null = null;
  let showStickers = false;
  let forwardTarget: ChatMessage | null = null;
  let lastEditId: number | null = null;

  $: meId = $auth.user?.id ?? -1;
  $: isGroup = $chat.activeType === 'group';
  $: accent = $chat.activeAccent ?? 'var(--accent-1)';
  $: name = $chat.activeTitle || 'Suhbat';
  $: messages = $chat.messages;
  $: peer = $chat.activePeer;
  $: avatar = !isGroup ? (peer?.avatarPath ?? null) : null;
  $: editing = $chat.editing;
  $: status = statusLine();

  $: if (editing && editing.id !== lastEditId) { draft = editing.content; lastEditId = editing.id ?? null; }
  $: if (!editing && lastEditId !== null) { lastEditId = null; }

  function statusLine(): string {
    if ($chat.peerTyping) return isGroup ? `${$chat.typingName} yozyapti…` : 'yozyapti…';
    if (isGroup) return `${$chat.activeMemberCount} a‘zo`;
    if (peer?.online) return 'online';
    if (peer?.lastSeen) return 'oxirgi marta ' + rel(peer.lastSeen);
    return '';
  }
  function rel(iso: string): string {
    const m = Math.floor((Date.now() - Date.parse(iso)) / 60000);
    if (m < 1) return 'hozirgina'; if (m < 60) return `${m} daqiqa oldin`;
    const h = Math.floor(m / 60); if (h < 24) return `${h} soat oldin`;
    const d = Math.floor(h / 24); if (d < 7) return `${d} kun oldin`;
    return new Date(iso).toLocaleDateString();
  }

  afterUpdate(() => { if (messages.length !== lastCount) { lastCount = messages.length; scrollEnd(); } });
  async function scrollEnd() { await tick(); if (scroller) scroller.scrollTop = scroller.scrollHeight; }

  function onInput() { if (editing) return; if (!typingSent) { emitTyping(conversationId, true); typingSent = true; } if (typingTimer) clearTimeout(typingTimer); typingTimer = setTimeout(stopTyping, 1500); }
  function stopTyping() { if (typingSent) { emitTyping(conversationId, false); typingSent = false; } if (typingTimer) { clearTimeout(typingTimer); typingTimer = null; } }
  async function submit() {
    const t = draft.trim(); if (!t) return;
    if (editing) { draft = ''; await chat.submitEdit(t); }
    else { draft = ''; stopTyping(); await chat.sendMessage(t); }
  }
  function onKey(e: KeyboardEvent) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }
  function onFile(e: Event) { const f = (e.target as HTMLInputElement).files?.[0]; if (f) chat.sendFile(f); (e.target as HTMLInputElement).value = ''; }
  function cancelEdit() { chat.cancelEdit(); draft = ''; }
  onDestroy(stopTyping);
</script>

<div class="chat" style="--c:{accent}" in:receive={{ key: conversationId }} out:send={{ key: conversationId }}>
  <header>
    <button class="back" on:click={() => chat.close()} aria-label="Orqaga">←</button>
    <div class="avatar" class:group={isGroup}>
      {#if avatar}<img src={avatar} alt="" />{:else}{initials(name)}{/if}
      {#if peer?.online}<span class="online"></span>{/if}
    </div>
    <div class="who"><h2>{name}</h2>{#if status}<span class="status" class:typing={$chat.peerTyping}>{status}</span>{/if}</div>
  </header>

  <div class="messages" bind:this={scroller}>
    {#if $chat.loadingMessages}<p class="state">Yuklanmoqda…</p>
    {:else if messages.length === 0}<p class="state">Birinchi xabarni yozing 👋</p>
    {:else}{#each messages as m (m.id ?? m.clientId)}<MessageItem msg={m} {meId} {isGroup} on:forward={(e) => (forwardTarget = e.detail)} />{/each}{/if}
  </div>

  {#if editing}
    <div class="editbar"><div class="eb-text"><b>✎ Tahrirlash</b><span>{editing.content}</span></div><button on:click={cancelEdit}>✕</button></div>
  {:else if $chat.replyingTo}
    <div class="editbar reply"><div class="eb-text"><b>↩ {$chat.replyingTo.senderName}</b><span>{$chat.replyingTo.content || '🖼/📎'}</span></div><button on:click={() => chat.setReply(null)}>✕</button></div>
  {/if}

  {#if showStickers}<div class="stickers"><StickerPicker onClose={() => (showStickers = false)} /></div>{/if}

  <footer>
    {#if !editing}
      <button class="icon" on:click={() => fileInput.click()} aria-label="Biriktirish">📎</button>
      <button class="icon" on:click={() => (showStickers = !showStickers)} aria-label="Stiker">😊</button>
    {/if}
    <input type="file" bind:this={fileInput} on:change={onFile} hidden />
    <textarea bind:value={draft} on:input={onInput} on:keydown={onKey} rows="1" placeholder={editing ? 'Tahrirlang…' : 'Xabar yozing…'}></textarea>
    <button class="sendbtn" on:click={submit} disabled={!draft.trim()} aria-label="Yuborish">{editing ? '✓' : '➤'}</button>
  </footer>
</div>

{#if forwardTarget}<ForwardModal conversations={$chat.conversations} message={forwardTarget} onClose={() => (forwardTarget = null)} />{/if}

<style>
  .chat { position: fixed; inset: 0; z-index: 20; display: flex; flex-direction: column; background: var(--bg); }
  header { display: flex; align-items: center; gap: 12px; padding: 12px 14px; background: var(--c); border-bottom: var(--border); }
  .back { border: var(--border); background: var(--surface); font-size: 1.2rem; cursor: pointer; color: var(--text); padding: 2px 10px; border-radius: var(--radius); box-shadow: var(--shadow-soft); }
  .avatar { position: relative; width: 42px; height: 42px; border: var(--border); border-radius: 50%; display: grid; place-content: center; color: #fff; font-weight: 700; font-family: var(--font-head); background: var(--accent-4); box-shadow: var(--shadow-soft); }
  .avatar img { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
  .avatar.group { border-radius: 12px; } .avatar.group img { border-radius: 10px; }
  .avatar .online { position: absolute; right: -3px; bottom: -3px; width: 13px; height: 13px; border-radius: 50%; background: var(--accent-2); border: 2px solid var(--ink); }
  .who h2 { font-size: 1.05rem; color: #141414; } .who .status { color: #141414; font-size: 0.8rem; font-weight: 500; } .who .status.typing { font-style: italic; }
  .messages { flex: 1; overflow-y: auto; padding: 14px; max-width: 760px; width: 100%; margin: 0 auto; }
  .state { text-align: center; color: var(--muted); margin-top: 30px; }
  .editbar { display: flex; align-items: center; gap: 10px; padding: 8px 14px; background: var(--accent-3); border-top: var(--border); max-width: 760px; width: 100%; margin: 0 auto; }
  .editbar.reply { background: color-mix(in srgb, var(--c) 35%, var(--surface)); }
  .editbar .eb-text { flex: 1; display: flex; flex-direction: column; font-size: 0.8rem; overflow: hidden; color: #141414; } .editbar span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .editbar button { border: var(--border); background: var(--surface); cursor: pointer; color: var(--text); font-size: 0.9rem; border-radius: var(--radius); padding: 2px 8px; }
  .stickers { max-width: 760px; width: 100%; margin: 0 auto; padding: 0 14px 6px; }
  footer { display: flex; gap: 8px; padding: 10px 14px; align-items: flex-end; background: var(--surface); border-top: var(--border); max-width: 760px; width: 100%; margin: 0 auto; }
  .icon { border: var(--border); background: var(--surface); font-size: 1.1rem; cursor: pointer; padding: 6px 9px; flex-shrink: 0; border-radius: var(--radius); box-shadow: var(--shadow-soft); }
  textarea { flex: 1; resize: none; border: var(--border); background: var(--bg); color: var(--text); border-radius: var(--radius); padding: 10px 12px; font-family: inherit; font-size: 1rem; max-height: 120px; outline: none; }
  textarea:focus { box-shadow: var(--shadow-soft); }
  .sendbtn { border: var(--border); cursor: pointer; width: 46px; height: 44px; border-radius: var(--radius); background: var(--c); color: #141414; font-size: 1.1rem; flex-shrink: 0; box-shadow: var(--shadow-soft); font-weight: 700; transition: transform var(--transition); }
  .sendbtn:disabled { opacity: 0.5; }
  .sendbtn:active:not(:disabled) { transform: translate(2px,2px); box-shadow: none; }
</style>
