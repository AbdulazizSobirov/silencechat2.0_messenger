<script lang="ts">
  import { auth } from '../lib/auth';
  let mode: 'login' | 'register' = 'login';
  let username = ''; let password = ''; let displayName = '';
  let error = ''; let busy = false;
  async function submit() {
    error = ''; busy = true;
    try {
      if (mode === 'login') await auth.login({ username: username.trim(), password });
      else await auth.register({ username: username.trim(), password, displayName: displayName.trim() });
    } catch (e: any) { error = e.message ?? 'Xatolik yuz berdi'; } finally { busy = false; }
  }
  function toggle() { mode = mode === 'login' ? 'register' : 'login'; error = ''; }
</script>
<div class="wrap">
  <div class="card">
    <div class="brand"><div class="orb"></div><h1>SilenceChat</h1></div>
    <p class="tagline">{mode === 'login' ? 'Xush kelibsiz' : 'Yangi hisob yarating'}</p>
    {#if mode === 'register'}<label>Ism<input bind:value={displayName} placeholder="Ismingiz" /></label>{/if}
    <label>Username<input bind:value={username} placeholder="username" autocapitalize="none" on:keydown={(e) => e.key === 'Enter' && submit()} /></label>
    <label>Parol<input type="password" bind:value={password} placeholder="••••••" on:keydown={(e) => e.key === 'Enter' && submit()} /></label>
    {#if error}<p class="error">{error}</p>{/if}
    <button class="primary" on:click={submit} disabled={busy}>{busy ? 'Kuting…' : mode === 'login' ? 'Kirish' : 'Ro‘yxatdan o‘tish'}</button>
    <p class="switch">{mode === 'login' ? 'Hisobingiz yo‘qmi?' : 'Hisobingiz bormi?'}<button class="link" on:click={toggle}>{mode === 'login' ? 'Ro‘yxatdan o‘ting' : 'Kiring'}</button></p>
  </div>
</div>
<style>
  .wrap { min-height: 100vh; display: grid; place-items: center; padding: 20px; }
  .card { background: var(--surface); border: var(--border); border-radius: var(--radius); box-shadow: var(--shadow-bubble); padding: 26px 22px; width: min(380px, 100%); display: flex; flex-direction: column; gap: 12px; }
  .brand { display: flex; align-items: center; gap: 12px; }
  .orb { width: 40px; height: 40px; border: var(--border); border-radius: 50%; background: var(--accent-1); }
  h1 { font-size: 1.6rem; }
  .tagline { color: var(--muted); margin: 0 0 6px; font-weight: 500; }
  label { display: flex; flex-direction: column; gap: 5px; font-size: 0.82rem; color: var(--muted); font-weight: 700; text-transform: uppercase; letter-spacing: .03em; }
  input { border: var(--border); background: var(--bg); color: var(--text); border-radius: var(--radius); padding: 11px 12px; font-size: 1rem; outline: none; }
  input:focus { box-shadow: var(--shadow-soft); }
  .error { color: #fff; background: var(--accent-5); border: var(--border); padding: 8px 10px; border-radius: var(--radius); font-size: 0.85rem; margin: 2px 0 0; font-weight: 700; }
  .primary { margin-top: 6px; border: var(--border); background: var(--accent); color: #141414; border-radius: var(--radius); padding: 13px; font-weight: 700; font-size: 1rem; cursor: pointer; box-shadow: var(--shadow-bubble); }
  .primary:active { transform: translate(2px,2px); box-shadow: var(--shadow-soft); }
  .primary:disabled { opacity: .6; }
  .switch { text-align: center; color: var(--muted); font-size: 0.88rem; margin: 4px 0 0; }
  .link { border: none; background: none; color: var(--accent-6); cursor: pointer; font: inherit; font-weight: 700; text-decoration: underline; }
</style>
