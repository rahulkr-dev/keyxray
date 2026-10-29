<script lang="ts">
	import { BRAND_NAME } from '#lib/brand.ts';
	import WaitlistForm from '#lib/WaitlistForm.svelte';
	import type { PageProps } from './$types';

	// `form` is set when a sign-up form anywhere on the site was submitted without JavaScript.
	let { form }: PageProps = $props();
</script>

<svelte:head>
	<title>Get your daily typing plan · {BRAND_NAME}</title>
</svelte:head>

<main class="flex max-w-xl flex-col gap-4 pt-6 pb-24">
	<p class="text-xs font-semibold tracking-widest text-accent uppercase">Coming soon</p>
	<h1 class="text-3xl leading-snug font-semibold text-balance">
		A daily plan that fixes your weak spots
	</h1>
	<p class="leading-relaxed text-subtle">
		Five minutes a day of practice built from your own Keyboard X-Ray: the exact keys, letter pairs
		and fingers that slow you down, drilled with real words and passages.
	</p>
	<div class="rounded-xl bg-surface p-5">
		<WaitlistForm source="waitlist-page" initial={form} />
	</div>
</main>
