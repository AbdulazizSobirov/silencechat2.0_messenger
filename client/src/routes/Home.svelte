<script lang="ts">
  import { onMount } from 'svelte';
  import { auth } from '../lib/auth';
  import { chat } from '../lib/chat';
  import { socketConnected } from '../lib/socket';
  import BubbleField from '../components/BubbleField.svelte';
  import ChatView from '../components/ChatView.svelte';
  import AddContactModal from '../components/AddContactModal.svelte';
  import Avatar from '../components/Avatar.svelte';
  import Profile from './Profile.svelte';
  import type { Peer, ConversationListItem } from '../lib/types';
  let showAdd = false; let showProfile = false; let query = '';
  let people: Peer[] = []; let searchTimer: ReturnType<typeof setTimeout> | null = null;
  onMount(() => { chat.init(); });
  const nameOf = (c: ConversationListItem) => c.type === 'group' ? (c.title ?? 'Guruh') : (c.peer?.displayName ?? 'Suhbat');
  $: filtered = query.trim() ? $chat.conversations.filter((c) => nameOf(c).toLowerCase().includes(query.trim().toLowerCase())) : $chat.conversations;
  function onSearch() { if (searchTimer) clearTimeout(searchTimer); const q = query.trim(); if (!q) { people = []; return; } searchTimer = setTimeout(async () => { people = await chat.searchUsers(q); }, 300); }
  async function openPerson(p: Peer) { query = ''; people = []; await chat.openDirect(p); }
</script>
<div class="screen">
  <header class="topbar">
    <button class="me" on:click={() => (showProfile = true)}>
      <Avatar name={$auth.user?.displayName ?? '?'} src={$auth.user?.avatarPath ?? null} size={40} accent="var(--accent-4)" />
      <div class="who"><b>{$auth.user?.displayName}</b><span class="dot" class:on={$socketConnected}></span></div>
    </button>
    <button class="gear" on:click={() => (showProfile = true)} aria-label="Sozlamalar">⚙</button>
  </header>
  {#if $chat.activeId === null}
    <main class="home">
      <div class="search">
        <input bind:value={query} on:input={onSearch} placeholder="Qidirish — suhbat yoki @username" />
        {#if query}<button class="clear" on:click={() => { query=''; people=[]; }}>✕</button>{/if}
      </div>
      {#if query.trim() && people.length}
        <div class="people">
          <p class="lbl">ODAMLAR</p>
          {#each people as p (p.id)}
            <button class="person" on:click={() => openPerson(p)}>
              <Avatar name={p.displayName} src={p.avatarPath ?? null} size={38} />
              <span class="pmeta"><b>{p.displayName}</b><span>@{p.username}</span></span><span class="go">→</span>
            </button>
          {/each}
        </div>
      {/if}
      <h1 class="title">{query.trim() ? 'SUHBATLAR' : 'PUFAKCHALAR'}</h1>
      <BubbleField conversations={filtered} onOpen={(c) => chat.openConversation(c)} />
    </main>
    <button class="fab" on:click={() => (showAdd = true)} aria-label="Qo‘shish">+</button>
  {:else}
    <ChatView conversationId={$chat.activeId} />
  {/if}
  {#if showAdd}<AddContactModal contacts={$chat.contacts} onClose={() => (showAdd = false)} />{/if}
  {#if showProfile}<Profile onClose={() => (showProfile = false)} />{/if}
</div>
<style>
  .screen { min-height: 100vh; }
  .topbar { display: flex; align-items: center; justify-content: space-between; padding: 12px 14px; max-width: 760px; margin: 0 auto; border-bottom: var(--border); }
  .me { display: flex; align-items: center; gap: 11px; border: none; background: transparent; cursor: pointer; color: var(--text); }
  .who { display: flex; align-items: center; gap: 8px; } .who b { font-size: 1rem; font-weight: 700; }
  .dot { width: 11px; height: 11px; border: var(--border); border-radius: 50%; background: var(--muted); } .dot.on { background: var(--accent-2); }
  .gear { border: var(--border); background: var(--surface); font-size: 1.2rem; cursor: pointer; color: var(--text); border-radius: var(--radius); padding: 4px 9px; box-shadow: var(--shadow-soft); }
  .home { max-width: 760px; margin: 0 auto; padding: 6px 12px; }
  .search { position: relative; margin: 10px 6px 4px; }
  .search input { width: 100%; border: var(--border); background: var(--surface); color: var(--text); border-radius: var(--radius); padding: 11px 38px 11px 12px; outline: none; font-size: 0.95rem; box-shadow: var(--shadow-soft); }
  .clear { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); border: none; background: transparent; color: var(--muted); cursor: pointer; font-size: 1rem; }
  .people { background: var(--surface); border: var(--border); border-radius: var(--radius); box-shadow: var(--shadow-soft); padding: 8px; margin: 8px 6px; }
  .lbl { color: var(--muted); font-size: 0.72rem; font-weight: 700; letter-spacing: .05em; margin: 4px 8px 6px; }
  .person { display: flex; align-items: center; gap: 12px; width: 100%; border: none; background: transparent; cursor: pointer; padding: 8px; border-radius: var(--radius); color: var(--text); text-align: left; }
  .person:hover { background: var(--accent-3); }
  .pmeta { display: flex; flex-direction: column; flex: 1; } .pmeta span { color: var(--muted); font-size: 0.8rem; }
  .go { font-weight: 700; }
  .title { text-align: center; font-size: 1.1rem; color: var(--text); font-weight: 700; letter-spacing: .08em; margin: 14px 0 4px; }
  .fab { position: fixed; right: 20px; bottom: 24px; z-index: 15; width: 60px; height: 60px; border: var(--border); border-radius: 50%; cursor: pointer; background: var(--accent-1); color: #141414; font-size: 2rem; line-height: 1; box-shadow: var(--shadow-bubble); transition: transform var(--transition); }
  .fab:active { transform: translate(3px,3px); box-shadow: var(--shadow-soft); }
</style>
