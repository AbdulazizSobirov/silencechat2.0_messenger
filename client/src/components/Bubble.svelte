<script lang="ts">
  import { send, receive } from '../lib/transition';
  import { initials } from '../lib/accent';
  import type { ConversationListItem } from '../lib/types';
  export let conv: ConversationListItem;
  $: isGroup = conv.type === 'group';
  $: name = isGroup ? (conv.title ?? 'Guruh') : (conv.peer?.displayName ?? 'Suhbat');
  $: accent = conv.accent ?? 'var(--accent-1)';
  $: avatar = !isGroup ? (conv.peer?.avatarPath ?? null) : null;
  $: preview = conv.lastMessage?.content ?? (isGroup ? `${conv.memberCount} a‘zo` : '');
  $: online = !isGroup && (conv.peer?.online ?? false);
  $: unread = conv.unread ?? 0;
</script>
<button class="bubble" style="--c:{accent}" in:receive={{ key: conv.id }} out:send={{ key: conv.id }} on:click title={name}>
  <span class="disk" class:group={isGroup}>
    {#if avatar}<img src={avatar} alt="" />{:else}{initials(name)}{/if}
    {#if isGroup}<span class="gico">👥</span>{/if}
    {#if online}<span class="online"></span>{/if}
    {#if unread > 0}<span class="badge">{unread > 99 ? '99+' : unread}</span>{/if}
  </span>
  <span class="name">{name}</span>
  {#if preview}<span class="preview">{preview}</span>{/if}
</button>
<style>
  .bubble { border: none; cursor: pointer; background: transparent; display: flex; flex-direction: column; align-items: center; gap: 8px; width: 116px; padding: 6px; color: var(--text); animation: float 6s ease-in-out infinite; }
  .bubble:nth-child(even){ animation-delay:-2s } .bubble:nth-child(3n){ animation-delay:-4s }
  .disk { position: relative; width: 82px; height: 82px; border: var(--border); border-radius: 50%; display: grid; place-content: center; font-family: var(--font-head); font-weight: 700; font-size: 1.8rem; color: #fff; background: var(--c); box-shadow: var(--shadow-bubble); transition: transform var(--transition); }
  .disk img { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
  .disk.group { border-radius: 20px; } .disk.group img { border-radius: 17px; }
  .bubble:hover .disk { transform: translate(-2px,-2px); }
  .bubble:active .disk { transform: translate(2px,2px); box-shadow: 2px 2px 0 0 var(--ink); }
  .gico { position: absolute; left: 2px; bottom: 2px; font-size: 0.9rem; z-index: 1; }
  .online { position: absolute; right: 4px; bottom: 4px; width: 16px; height: 16px; border-radius: 50%; background: var(--accent-2); border: var(--border); z-index: 1; }
  .badge { position: absolute; top: -6px; right: -6px; min-width: 22px; height: 22px; padding: 0 5px; border-radius: var(--radius-pill); background: var(--accent-5); color: #fff; font-size: 0.72rem; font-weight: 700; display: grid; place-content: center; border: var(--border); z-index: 1; }
  .name { font-weight: 700; font-size: 0.9rem; max-width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .preview { color: var(--muted); font-size: 0.76rem; max-width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  @keyframes float { 0%,100%{ transform: translateY(0) } 50%{ transform: translateY(-6px) } }
</style>
