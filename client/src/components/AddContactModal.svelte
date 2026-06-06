<script lang="ts">
  import { chat } from '../lib/chat';
  import { initials } from '../lib/accent';
  import type { Contact } from '../lib/types';
  export let contacts: Contact[] = [];
  export let onClose: () => void;
  let mode: 'contacts' | 'group' = 'contacts';
  let username = ''; let error = ''; let busy = false;
  let groupTitle = ''; let selected = new Set<number>();

  async function add() {
    error = ''; const u = username.trim(); if (!u) return; busy = true;
    try { await chat.addContact(u); username = ''; } catch (e: any) { error = e.message ?? 'Xatolik'; } finally { busy = false; }
  }
  async function openWith(c: Contact) { await chat.openDirect(c); onClose(); }
  function toggle(id: number) { selected.has(id) ? selected.delete(id) : selected.add(id); selected = new Set(selected); }
  async function createGroup() {
    error = ''; if (!groupTitle.trim()) { error = 'Guruh nomini kiriting'; return; }
    if (selected.size === 0) { error = 'Kamida bitta a‘zo tanlang'; return; }
    busy = true;
    try { await chat.createGroup(groupTitle.trim(), [...selected]); onClose(); }
    catch (e: any) { error = e.message ?? 'Xatolik'; } finally { busy = false; }
  }
</script>
<div class="backdrop" on:click={onClose} role="presentation">
  <div class="sheet" on:click|stopPropagation role="dialog">
    <div class="bar"></div>
    <div class="tabs">
      <button class:active={mode==='contacts'} on:click={() => (mode='contacts')}>Kontaktlar</button>
      <button class:active={mode==='group'} on:click={() => (mode='group')}>Yangi guruh</button>
    </div>
    {#if mode === 'contacts'}
      <div class="add">
        <input bind:value={username} placeholder="username" autocapitalize="none" on:keydown={(e)=>e.key==='Enter'&&add()} />
        <button class="go" on:click={add} disabled={busy || !username.trim()}>Qo‘shish</button>
      </div>
      {#if error}<p class="error">{error}</p>{/if}
      <div class="list">
        {#if contacts.length === 0}<p class="empty">Hali kontakt yo‘q.</p>
        {:else}{#each contacts as c (c.id)}
          <button class="contact" on:click={() => openWith(c)}>
            <span class="ava">{initials(c.displayName)}</span>
            <span class="meta"><b>{c.displayName}</b><span>@{c.username}</span></span><span class="arrow">→</span>
          </button>
        {/each}{/if}
      </div>
    {:else}
      <input class="gtitle" bind:value={groupTitle} placeholder="Guruh nomi" />
      {#if error}<p class="error">{error}</p>{/if}
      <p class="hint">A‘zolar ({selected.size}):</p>
      <div class="list">
        {#if contacts.length === 0}<p class="empty">Avval kontakt qo‘shing.</p>
        {:else}{#each contacts as c (c.id)}
          <button class="contact" class:sel={selected.has(c.id)} on:click={() => toggle(c.id)}>
            <span class="ava">{initials(c.displayName)}</span>
            <span class="meta"><b>{c.displayName}</b><span>@{c.username}</span></span>
            <span class="check">{selected.has(c.id) ? '✓' : '+'}</span>
          </button>
        {/each}{/if}
      </div>
      <button class="create" on:click={createGroup} disabled={busy}>Guruh yaratish</button>
    {/if}
    <button class="close" on:click={onClose}>Yopish</button>
  </div>
</div>
<style>
  .backdrop { position: fixed; inset: 0; z-index: 40; background: rgba(0,0,0,.5); display: flex; align-items: flex-end; justify-content: center; }
  .sheet { background: var(--surface); width: min(520px,100%); border: var(--border); border-bottom: none; border-radius: var(--radius) var(--radius) 0 0; padding: 10px 16px 20px; max-height: 82vh; overflow-y: auto; box-shadow: var(--shadow-bubble); }
  .bar { width: 46px; height: 5px; border-radius: var(--radius-pill); background: var(--ink); margin: 4px auto 12px; }
  .tabs { display: flex; gap: 8px; margin-bottom: 14px; }
  .tabs button { flex: 1; border: var(--border); background: var(--surface); color: var(--text); padding: 10px; border-radius: var(--radius); cursor: pointer; font-weight: 700; box-shadow: var(--shadow-soft); }
  .tabs button.active { background: var(--accent-3); color: #141414; }
  .add { display: flex; gap: 8px; } .add input, .gtitle { flex: 1; border: var(--border); background: var(--bg); color: var(--text); border-radius: var(--radius); padding: 11px 12px; outline: none; font-size: 1rem; }
  .gtitle { width: 100%; margin-bottom: 8px; }
  .go { border: var(--border); background: var(--accent); color: #141414; border-radius: var(--radius); padding: 0 16px; font-weight: 700; cursor: pointer; box-shadow: var(--shadow-soft); }
  .error { color: var(--accent-5); font-size: 0.85rem; margin: 8px 0 0; font-weight: 700; }
  .hint { color: var(--muted); font-size: 0.85rem; margin: 8px 0 4px; }
  .list { margin-top: 10px; display: flex; flex-direction: column; gap: 6px; }
  .empty { color: var(--muted); text-align: center; padding: 16px; font-size: 0.88rem; }
  .contact { display: flex; align-items: center; gap: 12px; border: var(--border); background: var(--surface); cursor: pointer; padding: 8px; border-radius: var(--radius); text-align: left; color: var(--text); box-shadow: var(--shadow-soft); }
  .contact.sel { background: var(--accent-3); color: #141414; }
  .contact:active { transform: translate(2px,2px); box-shadow: none; }
  .ava { width: 40px; height: 40px; border: var(--border); border-radius: 50%; display: grid; place-content: center; color: #fff; font-weight: 700; font-family: var(--font-head); background: var(--accent-4); flex-shrink: 0; }
  .meta { display: flex; flex-direction: column; flex: 1; } .meta span { color: var(--muted); font-size: 0.8rem; }
  .contact.sel .meta span { color: #141414; }
  .arrow, .check { font-weight: 700; width: 18px; text-align: center; }
  .create { width: 100%; margin-top: 14px; border: var(--border); background: var(--accent-2); color: #141414; padding: 13px; border-radius: var(--radius); cursor: pointer; font-weight: 700; box-shadow: var(--shadow-bubble); }
  .create:active { transform: translate(2px,2px); box-shadow: var(--shadow-soft); }
  .close { width: 100%; margin-top: 10px; border: var(--border); background: var(--surface); color: var(--text); padding: 12px; border-radius: var(--radius); cursor: pointer; font-weight: 700; box-shadow: var(--shadow-soft); }
</style>
