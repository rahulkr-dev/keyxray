<script lang="ts">
	import { untrack } from 'svelte';
	import { track } from '#lib/analytics/index.ts';
	import { BRAND_NAME } from '#lib/brand.ts';
	import PageMeta from '#lib/PageMeta.svelte';
	import { resolve } from '$app/paths';
	import { continueFrom, type PartRef, type StorySummary } from '#lib/library/books.ts';
	import { bigramsUrl, chapterHints, type BookBigrams } from '#lib/library/coverage.ts';
	import { loadProgress, type ReadingProgress } from '#lib/library/progress.ts';
	import { recentProfile, weakPairWeights } from '#lib/practice/plan.ts';
	import { loadSessions } from '#lib/storage/sessions.ts';
	import RichText from '#lib/xray/RichText.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const book = $derived(data.book);

	let progress = $state<ReadingProgress>({ completed: [], lastCompleted: null });
	/** Chapters that stand out for the typist's weak pairs, with those pairs. */
	let hints = $state.raw<Map<string, string[]>>(new Map());

	// Moving between books reuses this page, so progress reloads whenever the book changes.
	$effect(() => {
		const slug = book.slug;
		untrack(() => {
			progress = loadProgress(slug);
			track('book_viewed', { book: slug, parts_completed: progress.completed.length });
			hints = new Map();
			loadHints(slug);
		});
	});

	async function loadHints(slug: string) {
		const profile = recentProfile(await loadSessions());
		if (!profile) return;
		try {
			const bigrams = (await (await fetch(bigramsUrl(slug))).json()) as BookBigrams;
			if (slug === book.slug) hints = chapterHints(bigrams, weakPairWeights(profile));
		} catch {
			// Hints are a nicety; the contents work without them.
		}
	}

	const next = $derived(continueFrom(book, progress.lastCompleted));
	const nextStory = $derived(book.stories.find((s) => s.slug === next?.story));
	const totalParts = $derived(book.stories.reduce((sum, s) => sum + s.parts, 0));

	const doneIn = (story: StorySummary) =>
		progress.completed.filter((key) => key.startsWith(`${story.slug}/`)).length;

	const partHref = ({ story, part }: PartRef) =>
		resolve('/read/[book]/[story]/[part]', { book: book.slug, story, part: String(part) });

	/** The first part of a story not yet typed, or its first part once all are done. */
	function openPart(story: StorySummary): number {
		for (let part = 1; part <= story.parts; part++) {
			if (!progress.completed.includes(`${story.slug}/${part}`)) return part;
		}
		return 1;
	}
</script>

<PageMeta
	title="{book.title}: type it free · {BRAND_NAME}"
	description="Practise touch typing on {book.title} by {book.author}, in short parts of about five minutes each."
/>

<main class="flex flex-col gap-12 pt-6 pb-24">
	<header class="flex max-w-2xl flex-col gap-4">
		<a
			href={resolve('/read')}
			class="text-xs font-semibold tracking-widest text-accent uppercase hover:underline">Library</a
		>
		<h1 class="font-serif text-4xl leading-tight font-semibold text-balance sm:text-5xl">
			{book.title}
		</h1>
		<p class="leading-relaxed text-subtle">
			{book.author}, {book.year}. {book.blurb} Split into {totalParts} short parts you can type in about
			five minutes each.
		</p>

		<div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
			{#if next && nextStory}
				<a
					href={partHref(next)}
					class="rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
				>
					{progress.lastCompleted ? 'Continue reading' : 'Start reading'}
				</a>
				<span class="text-sm text-subtle">{nextStory.title}, part {next.part}</span>
			{:else}
				<p class="font-medium">You’ve typed the whole book. Well done.</p>
			{/if}
		</div>
		{#if progress.completed.length}
			<p class="text-sm text-muted">{progress.completed.length} of {totalParts} parts typed</p>
		{/if}
	</header>

	<section class="flex flex-col gap-4">
		<h2 class="text-lg font-semibold">Contents</h2>
		<ol class="flex flex-col">
			{#each book.stories as story (story.slug)}
				{@const done = doneIn(story)}
				<li class="border-t border-(--hairline)">
					<a
						href={partHref({ story: story.slug, part: openPart(story) })}
						class="grid grid-cols-[2rem_1fr_auto] items-center gap-x-3 gap-y-1 py-3 hover:bg-surface/60 focus-visible:outline-2 focus-visible:outline-accent sm:grid-cols-[2rem_1fr_10rem_auto]"
					>
						<span class="font-mono text-sm text-muted">{story.number}</span>
						<span class="flex flex-col">
							<span class="font-serif text-lg">{story.title}</span>
							{#if hints.has(story.slug)}
								<span class="text-xs text-subtle">
									Good practice for <RichText
										parts={hints
											.get(story.slug)!
											.flatMap((code, i) => (i ? [', ', { code }] : [{ code }]))}
									/>
								</span>
							{/if}
						</span>
						<span class="meter col-start-2 sm:col-start-3" aria-hidden="true">
							<span style:width="{(done / story.parts) * 100}%"></span>
						</span>
						<span class="row-start-1 text-right text-xs text-subtle tabular-nums sm:col-start-4"
							>{done ? `${done} / ${story.parts}` : `${story.parts} parts`}</span
						>
					</a>
				</li>
			{/each}
		</ol>
	</section>

	<section class="flex max-w-2xl flex-col items-start gap-3 rounded-xl bg-surface p-5 sm:p-6">
		<h2 class="text-lg font-semibold">Want practice built around your mistakes?</h2>
		<p class="text-sm leading-relaxed text-subtle">
			Daily practice drills the letter pairs that slow you down, using real words, then carries on
			with this book. It takes about seven minutes.
		</p>
		<a
			href={resolve('/practice')}
			class="mt-1 rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			>Start today’s practice</a
		>
	</section>

	<p class="max-w-2xl text-xs leading-relaxed text-muted">{book.note}</p>
</main>

<style>
	/* The track is a lighter step of the fill's own hue, so state reads across the whole bar. */
	.meter {
		display: block;
		height: 4px;
		overflow: hidden;
		border-radius: 2px;
		background: color-mix(in srgb, var(--color-accent) 18%, transparent);
	}

	.meter > span {
		display: block;
		height: 100%;
		border-radius: 2px;
		background: var(--color-accent);
	}
</style>
