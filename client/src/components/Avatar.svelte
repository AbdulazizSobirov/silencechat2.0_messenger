<script lang="ts">
  import { initials } from '../lib/accent';
  export let name = '';
  export let src: string | null = null;
  export let size = 42;
  export let accent = 'var(--accent-1)';
  export let square = false;
</script>
{#if src}
  <img class="av" class:square src={src} alt={name} style="--s:{size}px" />
{:else}
  <span class="av disk" class:square style="--s:{size}px; --c:{accent}; font-size:{size*0.42}px">{initials(name)}</span>
{/if}
<style>
  .av { width: var(--s); height: var(--s); border: var(--border); border-radius: 50%; object-fit: cover; flex-shrink: 0; box-shadow: var(--shadow-soft); }
  .av.square { border-radius: calc(var(--s) * 0.24); }
  .disk { display: grid; place-content: center; color: #fff; font-weight: 700; font-family: var(--font-head); background: var(--c); }
</style>
