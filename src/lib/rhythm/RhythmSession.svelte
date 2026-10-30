<script lang="ts">
	import { onDestroy, onMount, tick, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { track } from '#lib/analytics/index.ts';
	import {
		blockAt,
		paceWpm,
		randomWords,
		rhythmDurationMs,
		rhythmPlan,
		rhythmReport,
		transitions,
		type RhythmBlock,
		type RhythmBlockResult
	} from '#lib/engine/index.ts';
	import { recentProfile } from '#lib/practice/plan.ts';
	import { loadLayout } from '#lib/preferences.ts';
	import { loadSessions, saveTypingTest } from '#lib/storage/sessions.ts';
	import TypingSurface from '#lib/typing/TypingSurface.svelte';
	import { TypingTest } from '#lib/typing/test.svelte.ts';

	/** Enough words that even a fast pushed block won't run out. */
	const WORD_COUNT = 400;
	/** Live pace looks back this far. */
	const PACE_WINDOW_MS = 3000;
	/** Within this share of the target counts as on pace. */
	const ON_PACE = 0.1;

	let phase = $state<'loading' | 'empty' | 'ready'>('loading');
	let baselineMs = 0;
	let plan = $state.raw<RhythmBlock[]>([]);
	let test = $state.raw<TypingTest | null>(null);
	let report = $state.raw<RhythmBlockResult[]>([]);
	let summary = $state<HTMLElement>();

	onMount(async () => {
		const profile = recentProfile(await loadSessions());
		if (!profile) {
			phase = 'empty';
			return;
		}
		baselineMs = profile.baselineMs;
		plan = rhythmPlan(baselineMs);
		test = new TypingTest({
			durationMs: rhythmDurationMs(plan),
			makeText: () => randomWords(WORD_COUNT).join(' ')
		});
		phase = 'ready';
	});

	onDestroy(() => test?.destroy());

	const block = $derived(plan[blockAt(plan, test?.elapsedMs ?? 0)]);
	const blockIndex = $derived(plan.indexOf(block));

	/** The typist's pace over the last few seconds, compared with the block's target. */
	const livePace = $derived.by(() => {
		if (!test || test.phase !== 'running' || !block) return null;
		const since = test.elapsedMs - PACE_WINDOW_MS;
		const recent = transitions(test.log).flatMap((t) =>
			t.ms !== null && t.at >= since ? [t.ms] : []
		);
		if (recent.length < 5) return null;
		const ms = recent.reduce((a, b) => a + b, 0) / recent.length;
		const off = (ms - block.targetMs) / block.targetMs;
		return off < -ON_PACE ? 'ahead' : off > ON_PACE ? 'behind' : 'on pace';
	});

	$effect(() => {
		if (test?.phase === 'running')
			untrack(() => track('rhythm_started', { baseline_ms: Math.round(baselineMs) }));
	});

	$effect(() => {
		if (test?.phase !== 'finished' || !test.stats) return;
		const finished = test;
		untrack(() => {
			report = rhythmReport(finished.log, plan);
			saveTypingTest(finished, {
				mode: 'rhythm',
				layout: loadLayout(),
				source: { kind: 'rhythm', baselineMs: Math.round(baselineMs) }
			});
			track('rhythm_completed', {
				blocks: report.length,
				steadiness_ease: steadinessOf('ease'),
				steadiness_push: steadinessOf('push')
			});
			tick().then(() => summary?.focus({ preventScroll: true }));
		});
	});

	/** Average steadiness across the blocks of one kind, or `null` if none were judged. */
	function steadinessOf(kind: RhythmBlock['kind']): number | null {
		const blocks = report.filter((b) => b.kind === kind);
		if (!blocks.length) return null;
		return Math.round(blocks.reduce((sum, b) => sum + b.steadiness, 0) / blocks.length);
	}

	const headline = $derived.by(() => {
		const ease = steadinessOf('ease');
		const push = steadinessOf('push');
		if (ease === null || push === null) return 'Keep typing through every block for a full report';
		if (push >= ease - 5)
			return `You held your rhythm at the faster pace: ${push} steady, against ${ease} when easing`;
		return `Pushing cost you steadiness: ${ease} when easing, ${push} when pushing`;
	});

	const KIND_LABEL = { ease: 'Ease', push: 'Push' } as const;
	const formatWpm = (ms: number) => `${Math.round(paceWpm(ms))} wpm`;

	function onwindowkeydown(e: KeyboardEvent) {
		const onControl = document.activeElement?.closest('button, a[href], input, select, textarea');
		if (test?.phase === 'finished' && e.key === 'Enter' && !onControl) {
			e.preventDefault();
			test.restart();
		}
	}
</script>

<svelte:window onkeydown={onwindowkeydown} />

{#if phase === 'empty'}
	<section class="flex max-w-xl flex-col items-start gap-4 pt-10">
		<p class="text-xs font-semibold tracking-widest text-accent uppercase">Rhythm</p>
		<h1 class="text-3xl font-semibold text-balance">Take the X-Ray first</h1>
		<p class="leading-relaxed text-subtle">
			Rhythm mode sets its pace from your own typing, so it needs a test to start from.
		</p>
		<a
			href={resolve('/')}
			class="mt-2 rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			>Take the typing test</a
		>
	</section>
{:else if phase === 'ready' && test && block}
	<section class="flex flex-col gap-6 pt-6">
		<header class="flex flex-wrap items-end justify-between gap-4">
			<div class="flex flex-col gap-1">
				<p class="text-xs font-semibold tracking-widest text-accent uppercase">
					Rhythm · block {blockIndex + 1} of {plan.length}
				</p>
				<p class="flex items-center gap-3 text-lg font-medium">
					<span
						class="beat"
						class:push={block.kind === 'push'}
						style:animation-duration="{block.targetMs}ms"
						aria-hidden="true"
					></span>
					{KIND_LABEL[block.kind]}: {formatWpm(block.targetMs)}
				</p>
				<p class="text-sm text-subtle" aria-live="polite">
					{test.phase === 'ready'
						? 'Find the beat, then start typing. Keep each keystroke even.'
						: block.kind === 'ease'
							? 'Just below your usual pace. Smooth and even.'
							: 'Just above your usual pace. Stay even as you speed up.'}
				</p>
			</div>
			<div class="flex flex-col items-end gap-1">
				<p
					class="font-mono text-2xl tabular-nums"
					class:text-accent={test.phase === 'running'}
					class:text-muted={test.phase !== 'running'}
				>
					{Math.ceil(test.remainingMs / 1000)}
				</p>
				{#if livePace}
					<p class="text-xs text-subtle">{livePace}</p>
				{/if}
			</div>
		</header>

		<div class="segments" aria-hidden="true">
			{#each plan as item, i (item.startMs)}
				<span
					class:push={item.kind === 'push'}
					class:done={i < blockIndex}
					class:current={i === blockIndex}
				></span>
			{/each}
		</div>

		{#if test.phase !== 'finished'}
			<TypingSurface {test} label="Rhythm: type the words shown at an even pace" />
		{:else}
			<div
				bind:this={summary}
				tabindex="-1"
				class="flex flex-col gap-6 rounded-xl bg-surface p-6 outline-none"
				aria-live="polite"
			>
				<div>
					<p class="text-xs font-semibold tracking-widest text-accent uppercase">Rhythm complete</p>
					<h1 class="mt-1 text-2xl leading-snug font-semibold text-balance">{headline}</h1>
					<p class="mt-2 text-sm text-subtle">
						Steadiness is how evenly your keystrokes were spaced, out of 100. Speed grows on top of
						an even rhythm.
					</p>
				</div>
				{#if report.length}
					<table class="w-full text-left text-sm tabular-nums">
						<thead class="text-xs text-subtle">
							<tr>
								<th class="py-1 font-medium">Block</th>
								<th class="py-1 text-right font-medium">Target</th>
								<th class="py-1 text-right font-medium">You</th>
								<th class="py-1 text-right font-medium">Steadiness</th>
							</tr>
						</thead>
						<tbody>
							{#each report as result, i (result.startMs)}
								<tr class="border-t border-(--hairline)">
									<td class="py-1.5">{i + 1}. {KIND_LABEL[result.kind]}</td>
									<td class="py-1.5 text-right">{formatWpm(result.targetMs)}</td>
									<td class="py-1.5 text-right">{formatWpm(result.actualMs)}</td>
									<td class="py-1.5 text-right">{result.steadiness}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				{/if}
				<div class="flex flex-wrap items-center gap-3">
					<button
						class="rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
						onclick={() => test?.restart()}>Go again</button
					>
					<span class="text-xs text-muted">or press <kbd class="font-mono">enter</kbd></span>
				</div>
			</div>
		{/if}
	</section>
{/if}

<style>
	/* The metronome: a small dot that pulses once per target keystroke. */
	.beat {
		display: inline-block;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--color-subtle);
		animation: beat linear infinite;
	}

	.beat.push {
		background: var(--color-accent);
	}

	@keyframes beat {
		0% {
			transform: scale(1.35);
			opacity: 1;
		}
		60%,
		100% {
			transform: scale(0.8);
			opacity: 0.45;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.beat {
			animation: none;
		}
	}

	.segments {
		display: flex;
		gap: 4px;
	}

	.segments span {
		flex: 1;
		height: 4px;
		border-radius: 2px;
		background: color-mix(in srgb, var(--color-subtle) 25%, transparent);
	}

	.segments span.push {
		background: color-mix(in srgb, var(--color-accent) 25%, transparent);
	}

	.segments span.done,
	.segments span.current {
		background: var(--color-subtle);
	}

	.segments span.push.done,
	.segments span.push.current {
		background: var(--color-accent);
	}
</style>
