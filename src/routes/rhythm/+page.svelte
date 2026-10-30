<script lang="ts">
	import { BRAND_NAME } from '#lib/brand.ts';
	import PageMeta from '#lib/PageMeta.svelte';
	import RhythmSession from '#lib/rhythm/RhythmSession.svelte';
</script>

<PageMeta
	title="Rhythm · {BRAND_NAME}"
	description="Type to a metronome set from your own pace, alternating just below and just above it, to build an even rhythm."
/>

<main class="flex flex-1 flex-col pb-24">
	<RhythmSession />
</main>
