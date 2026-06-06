<script lang="ts">
  import { chat } from '../lib/chat';
  export let onClose: () => void;
  const stickers = ['😀','😂','😍','🥳','😎','🤔','😴','😭','👍','🙏','👏','🔥','💯','❤️','🎉','✅','🚀','🌟','☕','🍕','⚽','🎁','💪','🤝'];
  function pick(e: string) { chat.sendSticker(e); onClose(); }
</script>
<div class="wrap">
  {#each stickers as s}<button on:click={() => pick(s)}>{s}</button>{/each}
</div>
<style>
  .wrap { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; padding: 8px; background: var(--surface); border: var(--border); border-radius: var(--radius); box-shadow: var(--shadow-bubble); max-width: 320px; }
  button { border: none; background: transparent; font-size: 1.7rem; cursor: pointer; padding: 5px; border-radius: 6px; }
  button:hover { background: var(--accent-3); }
</style>
