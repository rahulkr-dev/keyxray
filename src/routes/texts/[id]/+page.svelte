<script lang="ts">
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { BRAND_NAME } from '#lib/brand.ts';
	import { continueFrom, type Book, type PartRef } from '#lib/library/books.ts';
	import { loadProgress, type ReadingProgress } from '#lib/library/progress.ts';
	import { loadText } from '#lib/storage/texts.ts';
	import { textAsBook, textProgressKey } from '#lib/texts/texts.ts';

	let book = $state.raw<Book | null>(null);
	let missing = $state(false);
	let progress = $state<ReadingProgress>({ completed: [], lastCompleted: null });

	$effect(() => {
		const id = page.params.id!;
		untrack(async () => {
			const text = await loadText(id);
			missing = !text;
			book = text && textAsBook(text);
			progress = loadProgress(textProgressKey(id));
		});
	});

	const next = $derived(book && continueFrom(book, progress.lastCompleted));
	const totalParts = $derived(book?.stories.reduce((sum, s) => sum + s.parts, 0) ?? 0);
	const partHref = (id: string, { story, part }: PartRef) =>
		resolve('/texts/[id]/[story]/[part]', { id, story, part: String(part) });
</script>

<svelte:head>
	<title>{book?.title ?? 'Your text'} · {BRAND_NAME}</title>
</svelte:head>

<main class="flex flex-col gap-10 pt-6 pb-24">
	<a
		href={resolve('/texts')}
		class="text-xs font-semibold tracking-widest text-accent uppercase hover:underline"
		>Your texts</a
	>
	{#if missing}
		<section class="flex max-w-xl flex-col gap-3">
			<h1 class="text-3xl font-semibold">That text isn’t here</h1>
			<p class="text-subtle">
				Texts are kept in the browser they were added in. It may have been removed, or added
				elsewhere.
			</p>
		</section>
	{:else if book}
		<header class="flex max-w-2xl flex-col gap-3">
			<h1 class="font-serif text-4xl leading-tight font-semibold text-balance">{book.title}</h1>
			<p class="text-subtle">
				{totalParts}
				{totalParts === 1 ? 'part' : 'parts'} of about five minutes each{progress.completed.length
					? `, ${progress.completed.length} typed`
					: ''}.
			</p>
			<div class="mt-2">
				{#if next}
					<a
						href={partHref(book.slug, next)}
						class="rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
					>
						{progress.lastCompleted ? 'Continue' : 'Start typing'}
					</a>
				{:else}
					<p class="font-medium">You’ve typed all of it. Well done.</p>
				{/if}
			</div>
		</header>

		{#if book.stories.length > 1}
			<section class="flex flex-col gap-3">
				<h2 class="text-lg font-semibold">Contents</h2>
				<ol class="flex flex-col">
					{#each book.stories as story (story.slug)}
						<li class="border-t border-(--hairline)">
							<a
								href={partHref(book.slug, { story: story.slug, part: 1 })}
								class="grid grid-cols-[2rem_1fr_auto] items-center gap-3 py-3 hover:bg-surface/60 focus-visible:outline-2 focus-visible:outline-accent"
							>
								<span class="font-mono text-sm text-muted">{story.number}</span>
								<span class="font-serif text-lg">{story.title}</span>
								<span class="text-xs text-subtle tabular-nums">{story.parts} parts</span>
							</a>
						</li>
					{/each}
				</ol>
			</section>
		{/if}
	{/if}
</main>
