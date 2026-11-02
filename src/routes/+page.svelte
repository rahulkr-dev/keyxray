<script lang="ts">
	import { onDestroy, onMount, untrack } from 'svelte';
	import {
		analyze,
		detectLayout,
		LAYOUTS,
		randomWords,
		seededRandom,
		type LayoutId
	} from '#lib/engine/index.ts';
	import { track } from '#lib/analytics/index.ts';
	import { BRAND_NAME } from '#lib/brand.ts';
	import PageMeta from '#lib/PageMeta.svelte';
	import { loadLayout, saveLayout } from '#lib/preferences.ts';
	import { resolve } from '$app/paths';
	import { countSessions, loadSessions, saveTypingTest } from '#lib/storage/sessions.ts';
	import TypingSurface from '#lib/typing/TypingSurface.svelte';
	import { TypingTest } from '#lib/typing/test.svelte.ts';
	import { compareWithPast } from '#lib/xray/comparison.ts';
	import XRayReport from '#lib/xray/XRayReport.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// The seed only matters for the first text, so reading it once is intended.
	// svelte-ignore state_referenced_locally
	const random = seededRandom(data.seed);
	const test = new TypingTest({ makeText: () => randomWords(250, random).join(' ') });

	let layout = $state<LayoutId>('qwerty');
	let layoutDetected = $state(false);
	let comparison = $state<string | null>(null);

	$effect(() => {
		const phase = test.phase;
		untrack(() => {
			if (phase === 'running') track('test_started', { layout });
			if (phase !== 'finished' || !test.stats) {
				comparison = null;
				return;
			}

			// The keystrokes reveal the computer's real layout (physical key + character typed),
			// which beats a selector the typist may never touch or may change by accident.
			const detected = detectLayout(test.log);
			layoutDetected = detected !== null;
			if (detected && detected.id !== layout) {
				layout = detected.id;
				saveLayout(layout);
			}

			const { stats } = test;
			saveTypingTest(test, { mode: 'test', layout, source: { kind: 'words' } }).then(
				async (saved) => {
					const sessions = await loadSessions();
					if (test.phase !== 'finished') return;
					const earlier = sessions.filter((s) => s.mode === 'test' && s.id !== saved?.id);
					comparison = compareWithPast(
						stats,
						earlier.map((s) => s.stats)
					);
				}
			);
			const result = analyze(test.log, LAYOUTS[layout], test.stats);
			track('test_completed', {
				wpm: Math.round(test.stats.wpm),
				accuracy: Math.round(test.stats.accuracy * 1000) / 1000,
				has_xray: result !== null,
				insight: result?.insight.kind ?? null,
				layout,
				layout_detected: layoutDetected
			});
		});
	});

	// Recomputed when the layout changes, so key labels and fingers follow the selector.
	const xray = $derived(
		test.phase === 'finished' && test.stats ? analyze(test.log, LAYOUTS[layout], test.stats) : null
	);

	let canRace = $state(false);

	onMount(async () => {
		layout = loadLayout();
		canRace = (await countSessions('test')) > 0;
	});
	onDestroy(() => test.destroy());

	// On the results page Tab must move between controls, so Enter starts a new test,
	// but only when no control has focus, so it never hijacks a focused button.
	function onwindowkeydown(e: KeyboardEvent) {
		const focused = document.activeElement;
		const onControl = focused?.closest('button, a[href], input, select, textarea, summary');
		if (test.phase === 'finished' && e.key === 'Enter' && !onControl) {
			e.preventDefault();
			test.restart();
		}
	}
</script>

<PageMeta
	title="{BRAND_NAME}: find out why your typing is stuck"
	description="A 60-second typing test that shows which keys, letter pairs and fingers are slowing you down."
/>

<svelte:window onkeydown={onwindowkeydown} />

<main
	class="flex flex-1 flex-col gap-6 pb-24"
	class:justify-center={test.phase !== 'finished'}
	class:pt-6={test.phase === 'finished'}
>
	{#if test.phase === 'finished' && test.stats}
		<XRayReport
			{xray}
			stats={test.stats}
			layout={LAYOUTS[layout]}
			{layoutDetected}
			{comparison}
			onlayoutchange={(id) => {
				layout = id;
				saveLayout(id);
			}}
			onrestart={() => test.restart()}
		/>
	{:else}
		<p
			class="font-mono text-2xl tabular-nums transition-colors"
			class:text-accent={test.phase === 'running'}
			class:text-muted={test.phase === 'ready'}
			aria-live="off"
		>
			{Math.ceil(test.remainingMs / 1000)}
		</p>
		<TypingSurface {test} />
		<div
			class="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-center text-xs text-muted"
		>
			<p>
				Start typing to begin · <kbd class="font-mono">tab</kbd> new words ·
				<kbd class="font-mono">esc</kbd> unfocus
			</p>
			{#if canRace}
				<a href={resolve('/race')} class="underline-offset-2 hover:text-ink hover:underline"
					>Race your best</a
				>
			{/if}
			<label class="flex items-center gap-1.5">
				Layout
				<select
					class="rounded border border-surface bg-paper px-1.5 py-0.5 text-ink focus-visible:outline-2 focus-visible:outline-accent"
					bind:value={layout}
					onchange={() => saveLayout(layout)}
				>
					{#each Object.values(LAYOUTS) as option (option.id)}
						<option value={option.id}>{option.name}</option>
					{/each}
				</select>
			</label>
		</div>
	{/if}
</main>
