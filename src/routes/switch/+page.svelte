<script lang="ts">
	import { BRAND_NAME } from '#lib/brand.ts';
	import PageMeta from '#lib/PageMeta.svelte';
	import SwitchProgram from '#lib/switch/SwitchProgram.svelte';
</script>

<PageMeta
	title="Switch layouts · {BRAND_NAME}"
	description="Learn Colemak or Dvorak in 30 short daily lessons, starting on the home row and unlocking letters as you go."
/>

<main class="flex flex-1 flex-col pb-24">
	<SwitchProgram />
</main>
