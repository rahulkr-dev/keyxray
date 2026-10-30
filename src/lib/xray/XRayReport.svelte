<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import {
		HESITATION_FACTOR,
		type Layout,
		type LayoutId,
		type SessionStats,
		type XRay
	} from '#lib/engine/index.ts';
	import ShareDialog from '#lib/share/ShareDialog.svelte';
	import FingerChart from './FingerChart.svelte';
	import KeyboardHeatmap from './KeyboardHeatmap.svelte';
	import RichText from './RichText.svelte';
	import SlowPairs from './SlowPairs.svelte';

	let {
		xray,
		stats,
		layout,
		layoutDetected,
		onlayoutchange,
		onrestart
	}: {
		xray: XRay | null;
		stats: SessionStats;
		layout: Layout;
		layoutDetected: boolean;
		onlayoutchange: (id: LayoutId) => void;
		onrestart: () => void;
	} = $props();

	let heading = $state<HTMLHeadingElement>();

	// Land focus on the finding: screen readers announce it, and Tab continues to the
	// actions below rather than jumping back to the layout selector in the page header.
	onMount(() => heading?.focus({ preventScroll: true }));

	/** Lots of typing but mostly wrong usually means Caps Lock or a mismatched keyboard layout. */
	const mismatched = $derived(!xray && stats.charKeystrokes >= 40 && stats.accuracy < 0.5);

	const RHYTHM_LABELS = { steady: 'Steady', uneven: 'Uneven', choppy: 'Choppy' } as const;

	const tiles = $derived([
		{ label: 'Words per minute', value: `${Math.round(stats.wpm)}`, hint: 'Correct characters' },
		{ label: 'Accuracy', value: `${Math.round(stats.accuracy * 100)}%`, hint: 'Right when typed' },
		{ label: 'True WPM', value: `${Math.round(stats.trueWpm)}`, hint: 'First-try characters only' },
		...(xray
			? [
					{
						label: 'Rhythm',
						value: `${xray.rhythm.score}`,
						hint: `${RHYTHM_LABELS[xray.rhythm.label]} · out of 100`
					}
				]
			: []),
		{
			label: 'Lost to corrections',
			value: `${(stats.correctionMs / 1000).toFixed(1)}s`,
			hint: 'Wrong keys and fixes'
		}
	]);
</script>

<article class="flex flex-col gap-12" aria-live="polite">
	<header class="flex max-w-2xl flex-col gap-3">
		<p class="text-xs font-semibold tracking-widest text-accent uppercase">Your Keyboard X-Ray</p>
		{#if xray}
			<h1
				bind:this={heading}
				tabindex="-1"
				class="text-2xl leading-snug font-semibold text-balance outline-none sm:text-3xl"
			>
				<RichText parts={xray.insight.title} />
			</h1>
			<p class="leading-relaxed text-subtle"><RichText parts={xray.insight.detail} /></p>
		{:else if mismatched}
			<h1
				bind:this={heading}
				tabindex="-1"
				class="text-2xl leading-snug font-semibold text-balance outline-none sm:text-3xl"
			>
				Most of your keystrokes didn't match the text
			</h1>
			<p class="leading-relaxed text-subtle">
				Check that Caps Lock is off and that your computer's keyboard layout matches the keys you
				are pressing, then take the test again.
			</p>
		{:else}
			<h1
				bind:this={heading}
				tabindex="-1"
				class="text-2xl leading-snug font-semibold text-balance outline-none sm:text-3xl"
			>
				Keep typing a little longer for your X-Ray
			</h1>
			<p class="leading-relaxed text-subtle">
				It needs about 20 clean keystrokes in a row to measure your timing reliably. Here are your
				basic results.
			</p>
		{/if}
		<div class="mt-2 flex flex-wrap gap-2">
			{#if xray}
				<ShareDialog {xray} {stats} {layout} />
			{/if}
			<button
				class="rounded-md bg-surface px-4 py-2 text-sm font-medium transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
				onclick={onrestart}
			>
				Take another test
			</button>
		</div>
	</header>

	<dl class="tiles">
		{#each tiles as tile (tile.label)}
			<div class="tile flex flex-col gap-1 bg-paper p-4">
				<dt class="text-xs text-subtle">{tile.label}</dt>
				<dd class="text-3xl font-semibold">{tile.value}</dd>
				<dd class="text-xs text-muted">{tile.hint}</dd>
			</div>
		{/each}
	</dl>

	{#if xray}
		<KeyboardHeatmap
			keys={xray.keys}
			{layout}
			{layoutDetected}
			{onlayoutchange}
			baselineMs={xray.baselineMs}
		/>

		<div class="grid gap-12 md:grid-cols-2">
			<SlowPairs pairs={xray.pairs} baselineMs={xray.baselineMs} />
			<FingerChart fingers={xray.fingers} />
		</div>

		<section class="flex flex-col gap-3">
			<h2 class="text-lg font-semibold">Where you pause</h2>
			{#if xray.hesitations.length}
				<p class="text-sm text-subtle">
					Keys you reached for after a pause of {(
						(xray.baselineMs * HESITATION_FACTOR) /
						1000
					).toFixed(2)}s or more
				</p>
				<ul class="flex flex-wrap gap-2">
					{#each xray.hesitations.slice(0, 8) as hesitation (hesitation.char)}
						<li class="flex items-center gap-2 rounded-md bg-surface px-2.5 py-1 text-sm">
							<span class="font-mono">{hesitation.char === ' ' ? 'space' : hesitation.char}</span>
							<span class="text-xs text-subtle">×{hesitation.count}</span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-sm text-subtle">No noticeable pauses. You kept moving the whole way.</p>
			{/if}
		</section>
	{/if}

	{#if xray}
		<section class="flex flex-col items-start gap-3 rounded-xl bg-surface p-5 sm:p-6">
			<h2 class="text-lg font-semibold">Fix these weak spots, a few minutes a day</h2>
			<p class="max-w-2xl text-sm leading-relaxed text-subtle">
				Your daily practice drills the slowest letter pairs in this X-Ray with real words, then puts
				them to work in a passage and ends with a quick check. It takes about seven minutes.
			</p>
			<a
				href={resolve('/practice')}
				class="mt-1 rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
				>Start today’s practice</a
			>
		</section>
	{/if}

	<footer class="flex flex-col items-center gap-2 border-t border-(--hairline) pt-10">
		<button
			class="rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			onclick={onrestart}
		>
			Take another test
		</button>
		<p class="text-xs text-muted">or press <kbd class="font-mono">enter</kbd></p>
	</footer>
</article>

<style>
	/* Flex rather than grid so a short last row stretches instead of leaving an empty cell. */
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
