<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { track } from '#lib/analytics/index.ts';
	import { loadLayout } from '#lib/preferences.ts';
	import type { SessionSource } from '#lib/storage/db.ts';
	import { saveTypingTest } from '#lib/storage/sessions.ts';
	import TypingSurface from '#lib/typing/TypingSurface.svelte';
	import { TypingTest } from '#lib/typing/test.svelte.ts';
	import { typingText, type Part, type PartRef, type StorySummary } from './books.ts';
	import { markCompleted } from './progress.ts';

	let {
		title,
		progressKey,
		source,
		story,
		part,
		ref,
		bookPart,
		next,
		nextStoryTitle,
		nextPreview
	}: {
		/** The book or imported text this part belongs to. */
		title: string;
		/** Where reading progress is kept (see `markCompleted`). */
		progressKey: string;
		/** How the finished part is saved, which also says where its pages are. */
		source: Extract<SessionSource, { kind: 'book' | 'text' }>;
		story: StorySummary;
		part: Part;
		ref: PartRef;
		bookPart: number;
		next: PartRef | null;
		nextStoryTitle: string | null;
		nextPreview: string | null;
	} = $props();

	// The parent recreates this component per part, so reading the props once is intended.
	// svelte-ignore state_referenced_locally
	const { text, paragraphStarts } = typingText(part);
	const test = new TypingTest({ durationMs: null, makeText: () => text });
	onDestroy(() => test.destroy());

	let summary = $state<HTMLElement>();

	const progress = $derived(test.cursor / test.chars.length);
	const contentsHref = $derived(
		source.kind === 'book'
			? resolve('/read/[book]', { book: source.book })
			: resolve('/texts/[id]', { id: source.text })
	);
	const nextHref = $derived.by(() => {
		if (!next) return contentsHref;
		const place = { story: next.story, part: String(next.part) };
		return source.kind === 'book'
			? resolve('/read/[book]/[story]/[part]', { book: source.book, ...place })
			: resolve('/texts/[id]/[story]/[part]', { id: source.text, ...place });
	});
	$effect(() => {
		// Reading funnels are measured for the library's books, not for people's own texts.
		const position =
			source.kind === 'book'
				? { book: source.book, story: ref.story, part: ref.part, book_part: bookPart }
				: null;
		if (test.phase === 'running' && position) track('part_started', position);
		if (test.phase !== 'finished' || !test.stats) return;
		markCompleted(progressKey, ref);
		saveTypingTest(test, { mode: 'reading', layout: loadLayout(), source });
		const result = {
			wpm: Math.round(test.stats.wpm),
			accuracy: Math.round(test.stats.accuracy * 1000) / 1000
		};
		if (position) track('part_completed', { ...position, ...result });
		else track('text_part_completed', result);
		tick().then(() => {
			summary?.focus({ preventScroll: true });
			summary?.scrollIntoView({ block: 'center', behavior: 'smooth' });
		});
	});

	function formatTime(ms: number): string {
		const seconds = Math.round(ms / 1000);
		return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
	}

	// Enter continues to the next part, unless a control has focus.
	function onwindowkeydown(e: KeyboardEvent) {
		const onControl = document.activeElement?.closest(
			'button, a[href], input, select, textarea, summary'
		);
		if (test.phase === 'finished' && e.key === 'Enter' && !onControl) {
			e.preventDefault();
			goto(nextHref);
		}
	}
</script>

<svelte:window onkeydown={onwindowkeydown} />

<div class="sticky top-0 z-10 -mx-4 bg-paper/90 px-4 py-2 backdrop-blur sm:-mx-8 sm:px-8">
	<div
		class="meter"
		role="progressbar"
		aria-label="Progress through this part"
		aria-valuemin={0}
		aria-valuemax={100}
		aria-valuenow={Math.round(progress * 100)}
	>
		<span style:width="{progress * 100}%"></span>
	</div>
</div>

<article class="mx-auto flex w-full max-w-[42rem] flex-col gap-8">
	<header class="flex flex-col gap-1">
		<a href={contentsHref} class="text-sm text-subtle hover:text-ink">← {title}</a>
		<h1 class="font-serif text-2xl font-semibold sm:text-3xl">{story.title}</h1>
		<p class="text-sm text-muted">Part {ref.part} of {story.parts}</p>
	</header>

	<TypingSurface
		{test}
		variant="page"
		{paragraphStarts}
		label="Type the passage from {story.title}, part {ref.part}"
	/>

	{#if test.phase === 'finished' && test.stats}
		<section
			bind:this={summary}
			tabindex="-1"
			class="flex flex-col gap-6 rounded-xl bg-surface p-6 outline-none"
			aria-live="polite"
		>
			<div>
				<p class="text-xs font-semibold tracking-widest text-accent uppercase">Part complete</p>
				<h2 class="mt-1 text-2xl font-semibold">
					{next ? 'Nicely done. Keep going?' : 'You’ve finished the book.'}
				</h2>
			</div>

			<dl class="flex flex-wrap gap-x-10 gap-y-3">
				<div>
					<dt class="text-xs text-subtle">Words per minute</dt>
					<dd class="text-3xl font-semibold">{Math.round(test.stats.wpm)}</dd>
				</div>
				<div>
					<dt class="text-xs text-subtle">Accuracy</dt>
					<dd class="text-3xl font-semibold">{Math.round(test.stats.accuracy * 100)}%</dd>
				</div>
				<div>
					<dt class="text-xs text-subtle">Time</dt>
					<dd class="text-3xl font-semibold">{formatTime(test.stats.durationMs)}</dd>
				</div>
			</dl>

			{#if next}
				<div class="flex flex-col gap-1 border-t border-(--hairline) pt-5">
					<p class="text-xs text-subtle">
						{next.story === ref.story
							? `Up next: part ${next.part}`
							: `Next story: ${nextStoryTitle}`}
					</p>
					{#if nextPreview}
						<p class="font-serif text-lg leading-relaxed">“{nextPreview}…”</p>
					{/if}
				</div>
			{/if}

			<div class="flex flex-wrap items-center gap-3">
				<a
					href={nextHref}
					class="rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
				>
					{next ? 'Continue' : 'Back to the book'}
				</a>
				{#if next}
					<a href={contentsHref} class="text-sm text-subtle hover:text-ink">Back to contents</a>
				{/if}
				<span class="text-xs text-muted">or press <kbd class="font-mono">enter</kbd></span>
			</div>
		</section>
	{:else}
		<p class="text-center text-xs text-muted">
			{test.phase === 'ready'
				? 'Start typing when you’re ready. There’s no timer.'
				: 'Mistakes are fine; keep going or fix them with backspace.'}
		</p>
	{/if}
</article>

<style>
	.meter {
		height: 3px;
		overflow: hidden;
		border-radius: 2px;
		background: color-mix(in srgb, var(--color-accent) 18%, transparent);
	}

	.meter > span {
		display: block;
		height: 100%;
		background: var(--color-accent);
		transition: width 150ms ease-out;
	}
</style>
