<script lang="ts">
	import { onDestroy, onMount, tick, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { track } from '#lib/analytics/index.ts';
	import { ghostCursor } from '#lib/engine/index.ts';
	import { loadLayout } from '#lib/preferences.ts';
	import type { StoredSession } from '#lib/storage/db.ts';
	import { loadSessions, saveTypingTest } from '#lib/storage/sessions.ts';
	import TypingSurface from '#lib/typing/TypingSurface.svelte';
	import { TEST_DURATION_MS, TypingTest } from '#lib/typing/test.svelte.ts';
	import { fastestRun, personalBest } from './runs.ts';

	let phase = $state<'loading' | 'empty' | 'racing'>('loading');
	let ghostRun = $state.raw<StoredSession | null>(null);
	let test = $state.raw<TypingTest | null>(null);
	let ghost = $state(0);
	let result = $state<HTMLElement>();
	let frame = 0;

	onMount(async () => {
		const sessions = await loadSessions();
		const best = personalBest(sessions);
		if (!best) {
			phase = 'empty';
			return;
		}
		ghostRun = fastestRun(sessions, best.text) ?? best;
		const text = best.text;
		test = new TypingTest({ durationMs: TEST_DURATION_MS, makeText: () => text });
		phase = 'racing';
	});

	// The animation frame is cancelled by the effect that requests it.
	onDestroy(() => test?.destroy());

	// The ghost moves every frame while the race runs, and waits at the start until then.
	$effect(() => {
		const running = test?.phase === 'running';
		if (!test || !ghostRun) return;
		if (test.phase === 'ready') ghost = 0;
		if (!running) return;
		const { log } = ghostRun;
		const current = test;
		const step = () => {
			ghost = ghostCursor(log, current.elapsedAt(performance.now()));
			frame = requestAnimationFrame(step);
		};
		untrack(() => track('race_started', {}));
		step();
		return () => cancelAnimationFrame(frame);
	});

	const margin = $derived(
		test?.stats && ghostRun ? Math.round(test.stats.wpm - ghostRun.stats.wpm) : 0
	);

	$effect(() => {
		if (test?.phase !== 'finished' || !test.stats || !ghostRun) return;
		const finished = test;
		const run = ghostRun;
		untrack(() => {
			ghost = ghostCursor(run.log, finished.stats!.durationMs);
			saveTypingTest(finished, {
				mode: 'race',
				layout: loadLayout(),
				source: { kind: 'race', ghost: run.id }
			});
			track('race_finished', { won: margin > 0, margin_wpm: margin });
			tick().then(() => result?.focus({ preventScroll: true }));
		});
	});

	function restart() {
		test?.restart();
		ghost = 0;
	}

	// Enter races again once a race is over, unless a control has focus.
	function onwindowkeydown(e: KeyboardEvent) {
		const onControl = document.activeElement?.closest('button, a[href], input, select, textarea');
		if (test?.phase === 'finished' && e.key === 'Enter' && !onControl) {
			e.preventDefault();
			restart();
		}
	}
</script>

<svelte:window onkeydown={onwindowkeydown} />

{#if phase === 'empty'}
	<section class="flex max-w-xl flex-col items-start gap-4 pt-10">
		<p class="text-xs font-semibold tracking-widest text-accent uppercase">Race your best</p>
		<h1 class="text-3xl font-semibold text-balance">There’s no best to race yet</h1>
		<p class="leading-relaxed text-subtle">
			Take the 60-second test first. Your fastest run becomes a ghost you can race on the same
			words, keystroke for keystroke.
		</p>
		<a
			href={resolve('/')}
			class="mt-2 rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			>Take the typing test</a
		>
	</section>
{:else if phase === 'racing' && test && ghostRun}
	<section class="flex flex-col gap-6 pt-6">
		<header class="flex flex-wrap items-end justify-between gap-4">
			<div class="flex flex-col gap-1">
				<p class="text-xs font-semibold tracking-widest text-accent uppercase">Race your best</p>
				<p class="text-sm text-subtle">
					Your ghost typed these words at {Math.round(ghostRun.stats.wpm)} wpm. Its caret is the faint
					one.
				</p>
			</div>
			<p
				class="font-mono text-2xl tabular-nums"
				class:text-accent={test.phase === 'running'}
				class:text-muted={test.phase !== 'running'}
			>
				{Math.ceil(test.remainingMs / 1000)}
			</p>
		</header>

		<TypingSurface
			{test}
			ghost={test.phase === 'ready' ? null : ghost}
			label="Race: type the words shown"
		/>

		{#if test.phase === 'finished' && test.stats}
			<div
				bind:this={result}
				tabindex="-1"
				class="flex flex-col gap-4 rounded-xl bg-surface p-6 outline-none"
				aria-live="polite"
			>
				<h1 class="text-2xl font-semibold">
					{margin > 0
						? `You beat your ghost by ${margin} wpm`
						: margin < 0
							? `Your ghost won by ${-margin} wpm`
							: 'A dead heat with your ghost'}
				</h1>
				<p class="text-sm text-subtle">
					You: {Math.round(test.stats.wpm)} wpm at {Math.round(test.stats.accuracy * 100)}%
					accuracy. Ghost: {Math.round(ghostRun.stats.wpm)} wpm at {Math.round(
						ghostRun.stats.accuracy * 100
					)}% accuracy.
					{margin > 0 ? 'Next time you’ll race this run.' : ''}
				</p>
				<div class="flex flex-wrap items-center gap-3">
					<button
						class="rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
						onclick={restart}>Race again</button
					>
					<span class="text-xs text-muted">or press <kbd class="font-mono">enter</kbd></span>
				</div>
			</div>
		{:else}
			<p class="text-center text-xs text-muted">
				{test.phase === 'ready'
					? 'Start typing and your ghost sets off with you · tab restarts'
					: 'Keep your own pace; accuracy counts too.'}
			</p>
		{/if}
	</section>
{/if}
