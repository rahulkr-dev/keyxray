<script lang="ts">
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { BRAND_NAME } from '#lib/brand.ts';
	import { partContext, type Book, type Story } from '#lib/library/books.ts';
	import PartReader from '#lib/library/PartReader.svelte';
	import { loadText } from '#lib/storage/texts.ts';
	import { textAsBook, textProgressKey } from '#lib/texts/texts.ts';

	let view = $state.raw<{ book: Book; story: Story; number: number } | null>(null);
	let missing = $state(false);

	// Moving to the next part reuses this page, so the part reloads with the URL.
	$effect(() => {
		const { id, story: slug, part } = page.params;
		untrack(async () => {
			const text = await loadText(id!);
			const story = text?.stories.find((s) => s.slug === slug);
			const number = Number(part);
			if (
				!text ||
				!story ||
				!Number.isInteger(number) ||
				number < 1 ||
				number > story.parts.length
			) {
				missing = true;
				view = null;
				return;
			}
			missing = false;
			view = { book: textAsBook(text), story, number };
		});
	});

	const context = $derived(view && partContext(view.book, view.story, view.number));
</script>

<svelte:head>
	<title>{view ? `${view.story.title}, part ${view.number}` : 'Your text'} · {BRAND_NAME}</title>
</svelte:head>

<main class="flex flex-col gap-6 pb-24">
	{#if missing}
		<section class="flex max-w-xl flex-col gap-3 pt-6">
			<h1 class="text-3xl font-semibold">That part isn’t here</h1>
			<p class="text-subtle">The text may have been removed from this browser.</p>
		</section>
	{:else if view && context}
		<!-- A fresh reader per part, so moving on starts a new typing session. -->
		{#key `${view.book.slug}/${context.ref.story}/${context.ref.part}`}
			<PartReader
				title={view.book.title}
				progressKey={textProgressKey(view.book.slug)}
				source={{ kind: 'text', text: view.book.slug, ...context.ref }}
				story={view.book.stories.find((s) => s.slug === view!.story.slug)!}
				part={view.story.parts[view.number - 1]}
				ref={context.ref}
				bookPart={context.bookPart}
				next={context.next}
				nextStoryTitle={context.nextStoryTitle}
				nextPreview={context.nextPreview}
			/>
		{/key}
	{/if}
</main>
