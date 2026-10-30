<script lang="ts">
	import { BRAND_NAME } from '#lib/brand.ts';
	import LanguagePractice from '#lib/language/LanguagePractice.svelte';
	import PageMeta from '#lib/PageMeta.svelte';
</script>

<PageMeta
	title="Languages · {BRAND_NAME}"
	description="Practise touch typing in Spanish or French with short beginner passages, translations for every word and a guide to typing accents."
/>

<main class="flex flex-1 flex-col pb-24">
	<LanguagePractice />
</main>
