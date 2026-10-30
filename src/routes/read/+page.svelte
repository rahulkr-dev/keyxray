<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { track } from '#lib/analytics/index.ts';
	import { BRAND_NAME } from '#lib/brand.ts';
	import type { LibraryEntry } from '#lib/library/books.ts';
	import { lastReadBook, loadProgress } from '#lib/library/progress.ts';
	import PageMeta from '#lib/PageMeta.svelte';
	import { loadSessions } from '#lib/storage/sessions.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/** Parts typed in each book, by slug. */
	let done = $state<Record<string, number>>({});
	let current = $state<string | null>(null);

	onMount(async () => {
		done = Object.fromEntries(
			data.library.map((entry) => [entry.slug, loadProgress(entry.slug).completed.length])
		);
		const started = data.library.filter((entry) => done[entry.slug]);
		track('library_viewed', {
			books_started: started.length,
			books_finished: started.filter(finished).length
		});
		const last = lastReadBook(await loadSessions());
		current = data.library.some((e) => e.slug === last && !finished(e))
			? last
			: (started.find((e) => !finished(e))?.slug ?? null);
	});

	const finished = (entry: LibraryEntry) => (done[entry.slug] ?? 0) >= entry.parts;
	const shelved = $derived(data.library.filter(finished));
	const reading = $derived(data.library.find((e) => e.slug === current));

	/** Hours at about five minutes a part. */
	const hours = (entry: LibraryEntry) => Math.max(1, Math.round((entry.parts * 5) / 60));
	const bookHref = (slug: string) => resolve('/read/[book]', { book: slug });
</script>

<PageMeta
	title="Library: type the classics · {BRAND_NAME}"
	description="Practise touch typing on ten classic books, in short parts of about five minutes each."
/>

<main class="flex flex-col gap-12 pt-6 pb-24">
	<header class="flex max-w-2xl flex-col gap-3">
		<p class="text-xs font-semibold tracking-widest text-accent uppercase">Library</p>
		<h1 class="font-serif text-4xl leading-tight font-semibold text-balance sm:text-5xl">
			Type your way through the classics
		</h1>
		<p class="leading-relaxed text-subtle">
			Ten public-domain books, each split into parts you can type in about five minutes. Practise on
			real prose and finish a book as you go.
		</p>
		{#if reading}
			<div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
				<a
					href={bookHref(reading.slug)}
					class="rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
					>Continue {reading.title}</a
				>
				<span class="text-sm text-subtle">{done[reading.slug]} of {reading.parts} parts typed</span>
			</div>
		{/if}
	</header>

	<section class="flex flex-col gap-4" aria-labelledby="shelf-heading">
		<div>
			<h2 id="shelf-heading" class="text-lg font-semibold">Your bookshelf</h2>
			<p class="text-sm text-subtle">
				{shelved.length
					? `${shelved.length} ${shelved.length === 1 ? 'book' : 'books'} typed from cover to cover`
					: 'Books you type to the end are shelved here.'}
			</p>
		</div>
		<ul class="shelf">
			{#each shelved as entry (entry.slug)}
				<li>
					<a
						href={bookHref(entry.slug)}
						class="spine"
						style:--height="{Math.min(11, 7 + entry.words / 30_000)}rem"
						title="{entry.title}, {entry.author}"
					>
						<span class="truncate">{entry.title}</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>

	<section class="flex flex-col gap-4">
		<h2 class="text-lg font-semibold">All books</h2>
		<ul class="grid gap-px overflow-hidden rounded-lg bg-(--hairline) sm:grid-cols-2">
			{#each data.library as entry (entry.slug)}
				{@const typed = done[entry.slug] ?? 0}
				<li class="flex bg-paper">
					<a
						href={bookHref(entry.slug)}
						class="flex w-full flex-col gap-2 p-5 hover:bg-surface/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
					>
						<span class="font-serif text-xl leading-snug font-semibold">{entry.title}</span>
						<span class="text-sm text-subtle">{entry.author}, {entry.year}</span>
						<span class="text-sm leading-relaxed text-subtle">{entry.blurb}</span>
						<span class="mt-auto flex items-center gap-3 pt-2 text-xs text-muted tabular-nums">
							{#if finished(entry)}
								<span class="font-medium text-accent">Finished</span>
							{:else if typed}
								<span class="meter" aria-hidden="true">
									<span style:width="{(typed / entry.parts) * 100}%"></span>
								</span>
								{typed} of {entry.parts} parts
							{:else}
								{entry.parts} parts · about {hours(entry)}
								{hours(entry) === 1 ? 'hour' : 'hours'}
							{/if}
						</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>

	<p class="text-sm text-subtle">
		Rather type something of your own?
		<a href={resolve('/texts')} class="text-ink underline underline-offset-2 hover:text-accent"
			>Add your own text</a
		>.
	</p>

	<section class="flex max-w-2xl flex-col items-start gap-3 rounded-xl bg-surface p-5 sm:p-6">
		<h2 class="text-lg font-semibold">Want practice built around your mistakes?</h2>
		<p class="text-sm leading-relaxed text-subtle">
			Daily practice drills the letter pairs that slow you down, using real words, then carries on
			with the book you’re reading. It takes about seven minutes.
		</p>
		<a
			href={resolve('/practice')}
			class="mt-1 rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			>Start today’s practice</a
		>
	</section>
</main>

<style>
	/* Spines stand on a shelf board; taller books are the longer ones. */
	.shelf {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 4px;
		min-height: 8rem;
		padding: 0 0.75rem;
		border-bottom: 6px solid var(--color-surface);
		box-shadow: 0 1px 0 var(--hairline);
	}

	.spine {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 2.5rem;
		height: var(--height);
		padding: 0.75rem 0;
		border-radius: 3px 3px 0 0;
		border-top: 6px solid var(--color-accent);
		background: var(--color-ink);
		color: var(--color-paper);
		font-family: var(--font-serif);
		font-size: 0.8125rem;
		writing-mode: vertical-rl;
		transition: transform 120ms ease-out;
	}

	.spine:hover,
	.spine:focus-visible {
		transform: translateY(-4px);
		outline: 2px solid var(--color-accent);
		outline-offset: 2px;
	}

	.meter {
		display: block;
		width: 5rem;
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

	@media (prefers-reduced-motion: reduce) {
		.spine {
			transition: none;
		}
	}
</style>
