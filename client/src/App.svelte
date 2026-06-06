<script lang="ts">
  import { onMount } from 'svelte';
  import { auth } from './lib/auth';
  import Login from './routes/Login.svelte';
  import Home from './routes/Home.svelte';
  onMount(() => { auth.init(); });
</script>
{#if $auth.loading}
  <div class="splash"><div class="orb"></div><p>SilenceChat</p></div>
{:else if $auth.user}
  <Home />
{:else}
  <Login />
{/if}
<style>
  .splash { min-height: 100vh; display: grid; place-content: center; justify-items: center; gap: 14px; }
  .orb { width: 60px; height: 60px; border: var(--border); border-radius: 50%; background: var(--accent-1); box-shadow: var(--shadow-bubble); animation: pulse 1s steps(2) infinite; }
  p { font-family: var(--font-head); font-weight: 700; letter-spacing: -.02em; color: var(--text); }
  @keyframes pulse { 0%{ transform: translate(0,0) } 100%{ transform: translate(-3px,-3px) } }
</style>
