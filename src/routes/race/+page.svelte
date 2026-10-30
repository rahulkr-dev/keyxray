<script lang="ts">
	import { BRAND_NAME } from '#lib/brand.ts';
	import PageMeta from '#lib/PageMeta.svelte';
	import GhostRace from '#lib/race/GhostRace.svelte';
</script>

<PageMeta
	title="Race your best · {BRAND_NAME}"
	description="Race a keystroke-by-keystroke replay of your own fastest typing test."
/>

<main class="flex flex-1 flex-col pb-24">
	<GhostRace />
</main>
