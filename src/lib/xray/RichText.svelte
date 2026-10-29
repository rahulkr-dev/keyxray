<script lang="ts">
	import type { RichText } from '#lib/engine/index.ts';

	let { parts }: { parts: RichText } = $props();
</script>

{#each parts as part, i (i)}{#if typeof part === 'string'}{part}{:else}<code
			class="rounded bg-surface px-1.5 py-0.5 font-mono text-[0.9em] whitespace-pre"
			>{part.code}</code
		>{/if}{/each}
