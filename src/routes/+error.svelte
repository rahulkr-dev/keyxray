<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { BRAND_NAME } from '#lib/brand.ts';

	const notFound = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{notFound ? 'Page not found' : 'Something went wrong'} · {BRAND_NAME}</title>
</svelte:head>

<main class="flex max-w-xl flex-col items-start gap-4 pt-16 pb-24">
	<p class="font-mono text-sm text-muted">Error {page.status}</p>
	<h1 class="text-3xl font-semibold text-balance">
		{notFound ? 'That page doesn’t exist' : 'Something went wrong'}
	</h1>
	<p class="leading-relaxed text-subtle">
		{notFound
			? 'The link may be mistyped, or the page may have moved.'
			: (page.error?.message ?? 'Please try again in a moment.')}
	</p>
	<div class="mt-2 flex flex-wrap items-center gap-4">
		<a
			href={resolve('/')}
			class="rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			>Take the typing test</a
		>
		<a href={resolve('/read')} class="text-sm text-subtle hover:text-ink">Read a book</a>
	</div>
</main>
