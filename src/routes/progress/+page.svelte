<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { BRAND_NAME } from '#lib/brand.ts';
	import { WEAK_SCORE, type Review } from '#lib/engine/index.ts';
	import PageMeta from '#lib/PageMeta.svelte';
	import {
		practiceDays,
		progressByDay,
		wpmChange,
		type ProgressDay
	} from '#lib/progress/history.ts';
	import ProgressChart from '#lib/progress/ProgressChart.svelte';
	import { detectPlateau } from '#lib/progress/plateau.ts';
	import { loadReviews } from '#lib/storage/reviews.ts';
	import { loadSessions } from '#lib/storage/sessions.ts';

	const DAY_MS = 86_400_000;

	let loaded = $state(false);
	let days = $state.raw<ProgressDay[]>([]);
	let reviews = $state.raw<Review[]>([]);
	let practisedThisWeek = $state(0);
	let now = $state(0);

	onMount(async () => {
		const [sessions, stored] = await Promise.all([loadSessions(), loadReviews()]);
		now = Date.now();
		days = progressByDay(sessions);
		reviews = [...stored].sort((a, b) => a.dueAt - b.dueAt);
		practisedThisWeek = practiceDays(sessions, now);
		loaded = true;
	});

	const change = $derived(wpmChange(days));
	const plateau = $derived(loaded ? detectPlateau(days, now) : null);
	const latest = $derived(days.at(-1));

	function nextReview(review: Review): string {
		const days = Math.ceil((review.dueAt - now) / DAY_MS);
		return days <= 0 ? 'Due today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
	}
</script>

<PageMeta
	title="Your progress · {BRAND_NAME}"
	description="Your typing speed and accuracy over time, and the letter pairs you’re working on."
/>

<main class="flex flex-col gap-12 pt-6 pb-24">
	{#if loaded && latest}
		<header class="flex max-w-2xl flex-col gap-3">
			<p class="text-xs font-semibold tracking-widest text-accent uppercase">Your progress</p>
			<h1 class="text-3xl leading-snug font-semibold text-balance">
				{#if change}
					{@const delta = Math.round(change.to - change.from)}
					{delta > 0
						? `You’re ${delta} wpm faster than in your first week`
						: delta < 0
							? `You’re ${-delta} wpm slower than in your first week`
							: 'You’re holding steady since your first week'}
				{:else}
					Your first results are in
				{/if}
			</h1>
			<p class="leading-relaxed text-subtle">
				{change
					? `Your first week averaged ${Math.round(change.from)} wpm; your latest week, ${Math.round(change.to)}.`
					: 'Keep practising for a week or so and your trend will show here.'}
			</p>
			{#if plateau}
				<p class="rounded-md bg-surface p-3 text-sm leading-relaxed">
					Your speed has held at about {Math.round(plateau.recentWpm)} wpm for two weeks. That’s normal;
					practice changes its approach when it happens, to get you moving again.
				</p>
			{/if}
		</header>

		<dl class="tiles">
			<div class="tile flex flex-col gap-1 bg-paper p-4">
				<dt class="text-xs text-subtle">Latest words per minute</dt>
				<dd class="text-3xl font-semibold">{Math.round(latest.wpm)}</dd>
			</div>
			<div class="tile flex flex-col gap-1 bg-paper p-4">
				<dt class="text-xs text-subtle">Latest accuracy</dt>
				<dd class="text-3xl font-semibold">{Math.round(latest.accuracy * 100)}%</dd>
			</div>
			<div class="tile flex flex-col gap-1 bg-paper p-4">
				<dt class="text-xs text-subtle">Practice days this week</dt>
				<dd class="text-3xl font-semibold">
					{practisedThisWeek} <span class="text-base font-normal text-subtle">of 7</span>
				</dd>
			</div>
		</dl>

		<section class="flex flex-col gap-4">
			<div>
				<h2 class="text-lg font-semibold">Words per minute</h2>
				<p class="text-sm text-subtle">Each day’s timed tests: X-Ray tests and practice checks</p>
			</div>
			<ProgressChart {days} />
		</section>

		{#if reviews.length}
			<section class="flex max-w-2xl flex-col gap-4">
				<div>
					<h2 class="text-lg font-semibold">Letter pairs you’re working on</h2>
					<p class="text-sm text-subtle">
						Each comes back sooner while it’s slow and less often once it isn’t
					</p>
				</div>
				<ul class="flex flex-col">
					{#each reviews as review (review.bigram)}
						<li
							class="grid grid-cols-[3rem_1fr_auto] items-center gap-3 border-t border-(--hairline) py-2 text-sm"
						>
							<span class="font-mono">{review.bigram}</span>
							<span class="text-subtle"
								>{review.score < WEAK_SCORE ? 'Caught up last time' : 'Still slow last time'}</span
							>
							<span class="text-muted">{nextReview(review)}</span>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	{:else if loaded}
		<section class="flex max-w-xl flex-col items-start gap-4">
			<p class="text-xs font-semibold tracking-widest text-accent uppercase">Your progress</p>
			<h1 class="text-3xl font-semibold text-balance">Nothing to show yet</h1>
			<p class="leading-relaxed text-subtle">
				Take the 60-second test and your speed and accuracy start showing here. Your results stay in
				this browser.
			</p>
			<a
				href={resolve('/')}
				class="mt-2 rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
				>Take the typing test</a
			>
		</section>
	{/if}
</main>

<style>
	.tiles {
		display: flex;
		flex-wrap: wrap;
		gap: 1px;
		overflow: hidden;
		border-radius: 0.5rem;
		background: var(--hairline);
		box-shadow: 0 0 0 1px var(--hairline);
	}

	.tile {
		flex: 1 1 9rem;
	}
</style>
