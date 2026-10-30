<script lang="ts">
	import { BRAND_NAME } from '#lib/brand.ts';
	import CodePractice from '#lib/code/CodePractice.svelte';
	import PageMeta from '#lib/PageMeta.svelte';
</script>

<PageMeta
	title="Code · {BRAND_NAME}"
	description="Practise typing real code in JavaScript, TypeScript, Python, Go, Rust and SQL, or paste your own."
/>

<main class="flex flex-1 flex-col pb-24">
	<CodePractice />
</main>
