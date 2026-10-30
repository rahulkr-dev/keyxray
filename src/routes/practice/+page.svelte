<script lang="ts">
	import { BRAND_NAME } from '#lib/brand.ts';
	import PageMeta from '#lib/PageMeta.svelte';
	import DailyPractice from '#lib/practice/DailyPractice.svelte';
</script>

<PageMeta
	title="Today’s practice · {BRAND_NAME}"
	description="A short daily session built from your own typing: a warm-up, a drill on your weak letter pairs, a passage and a quick check."
/>

<main class="flex flex-1 flex-col pb-24">
	<DailyPractice />
</main>
