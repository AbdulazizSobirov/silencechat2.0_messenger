<script lang="ts">
  import { auth } from '../lib/auth';
  import { chat } from '../lib/chat';
  import { theme, setTheme, type Theme } from '../lib/theme';
  import { uploadFile } from '../lib/api';
  import Avatar from '../components/Avatar.svelte';
  export let onClose: () => void;
  let displayName = $auth.user?.displayName ?? '';
  let bio = $auth.user?.bio ?? '';
  let avatarPath = $auth.user?.avatarPath ?? null;
  let fileInput: HTMLInputElement; let saving = false; let msg = ''; let error = '';
  async function onAvatar(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return; error = ''; saving = true;
    try { const up = await uploadFile(f); avatarPath = up.url; await auth.updateProfile({ avatarPath: up.url }); msg = 'Rasm yangilandi'; }
    catch (e: any) { error = e.message ?? 'Yuklab bo‘lmadi'; } finally { saving = false; }
  }
  async function save() {
    error = ''; msg = ''; saving = true;
    try { await auth.updateProfile({ displayName: displayName.trim(), bio: bio.trim() }); msg = 'Saqlandi ✓'; }
    catch (e: any) { error = e.message ?? 'Xatolik'; } finally { saving = false; }
  }
  async function logout() { chat.teardown(); await auth.logout(); }
  const themes: { v: Theme; label: string }[] = [{ v: 'system', label: 'Tizim' }, { v: 'light', label: 'Yorug‘' }, { v: 'dark', label: 'Tungi' }];
</script>
<div class="page">
  <header><button class="back" on:click={onClose} aria-label="Orqaga">←</button><h2>Profil va sozlamalar</h2></header>
  <section class="ava-row">
    <Avatar name={displayName} src={avatarPath} size={96} accent="var(--accent-4)" />
    <button class="change" on:click={() => fileInput.click()} disabled={saving}>Rasmni o‘zgartirish</button>
    <input type="file" accept="image/*" bind:this={fileInput} on:change={onAvatar} hidden />
  </section>
  <section class="card">
    <label>Ism<input bind:value={displayName} maxlength="64" /></label>
    <label>Bio<textarea bind:value={bio} rows="3" maxlength="300" placeholder="O‘zingiz haqingizda…"></textarea></label>
    <span class="uname">@{$auth.user?.username}</span>
    {#if error}<p class="error">{error}</p>{/if}{#if msg}<p class="ok">{msg}</p>{/if}
    <button class="save" on:click={save} disabled={saving}>{saving ? 'Saqlanmoqda…' : 'Saqlash'}</button>
  </section>
  <section class="card">
    <h3>Mavzu</h3>
    <div class="themes">{#each themes as t}<button class:active={$theme === t.v} on:click={() => setTheme(t.v)}>{t.label}</button>{/each}</div>
  </section>
  <button class="logout" on:click={logout}>Chiqish</button>
</div>
<style>
  .page { position: fixed; inset: 0; z-index: 30; background: var(--bg); overflow-y: auto; max-width: 600px; margin: 0 auto; }
  header { display: flex; align-items: center; gap: 12px; padding: 14px; border-bottom: var(--border); }
  .back { border: var(--border); background: var(--surface); font-size: 1.2rem; cursor: pointer; color: var(--text); border-radius: var(--radius); padding: 2px 10px; box-shadow: var(--shadow-soft); }
  .ava-row { display: grid; justify-items: center; gap: 12px; padding: 18px 16px; }
  .change { border: var(--border); background: var(--accent-3); color: #141414; padding: 9px 16px; border-radius: var(--radius); cursor: pointer; font-weight: 700; box-shadow: var(--shadow-soft); }
  .card { background: var(--surface); border: var(--border); border-radius: var(--radius); box-shadow: var(--shadow-soft); padding: 16px; margin: 0 16px 16px; display: flex; flex-direction: column; gap: 12px; }
  h3 { font-size: 1rem; }
  label { display: flex; flex-direction: column; gap: 5px; font-size: 0.8rem; color: var(--muted); font-weight: 700; text-transform: uppercase; letter-spacing: .03em; }
  input, textarea { border: var(--border); background: var(--bg); color: var(--text); border-radius: var(--radius); padding: 11px 12px; font-family: inherit; font-size: 1rem; outline: none; resize: none; }
  input:focus, textarea:focus { box-shadow: var(--shadow-soft); }
  .uname { color: var(--muted); font-size: 0.85rem; }
  .error { color: #fff; background: var(--accent-5); border: var(--border); padding: 6px 9px; border-radius: var(--radius); margin: 0; font-size: 0.85rem; font-weight: 700; }
  .ok { color: #141414; background: var(--accent-2); border: var(--border); padding: 6px 9px; border-radius: var(--radius); margin: 0; font-size: 0.85rem; font-weight: 700; }
  .save { border: var(--border); background: var(--accent); color: #141414; padding: 12px; border-radius: var(--radius); font-weight: 700; cursor: pointer; box-shadow: var(--shadow-bubble); }
  .save:active { transform: translate(2px,2px); box-shadow: var(--shadow-soft); }
  .themes { display: flex; gap: 8px; }
  .themes button { flex: 1; border: var(--border); background: var(--bg); color: var(--text); padding: 10px; border-radius: var(--radius); cursor: pointer; font-weight: 700; box-shadow: var(--shadow-soft); }
  .themes button.active { background: var(--accent-3); color: #141414; }
  .logout { margin: 0 16px 30px; width: calc(100% - 32px); border: var(--border); background: var(--accent-5); color: #fff; padding: 13px; border-radius: var(--radius); cursor: pointer; font-weight: 700; box-shadow: var(--shadow-bubble); }
  .logout:active { transform: translate(2px,2px); box-shadow: var(--shadow-soft); }
</style>
