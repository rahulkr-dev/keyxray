<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { analyze, LAYOUTS, randomWords, seededRandom, type LayoutId } from '#lib/engine/index.ts';
	import { loadLayout, saveLayout } from '#lib/preferences.ts';
	import TypingSurface from '#lib/typing/TypingSurface.svelte';
	import { TypingTest } from '#lib/typing/test.svelte.ts';
	import XRayReport from '#lib/xray/XRayReport.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// The seed only matters for the first text, so reading it once is intended.
	// svelte-ignore state_referenced_locally
	const random = seededRandom(data.seed);
	const test = new TypingTest({ makeText: () => randomWords(250, random).join(' ') });

	let layout = $state<LayoutId>('qwerty');

	// Recomputed when the layout changes, so key labels and fingers follow the selector.
	const xray = $derived(
		test.phase === 'finished' && test.stats ? analyze(test.log, LAYOUTS[layout], test.stats) : null
	);

	onMount(() => (layout = loadLayout()));
	onDestroy(() => test.destroy());

	function onwindowkeydown(e: KeyboardEvent) {
		if (test.phase === 'finished' && e.key === 'Tab') {
			e.preventDefault();
			test.restart();
		}
	}
</script>

<svelte:head>
	<title>Cadence: find out why your typing is stuck</title>
	<meta
		name="description"
		content="A 60-second typing test that shows which keys, letter pairs and fingers are slowing you down."
	/>
</svelte:head>

<svelte:window onkeydown={onwindowkeydown} />

<div class="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 sm:px-8">
	<header class="flex items-center justify-between py-6">
		<span class="font-mono text-lg font-semibold tracking-tight">cadence</span>

		<label class="flex items-center gap-2 text-sm text-subtle">
			Layout
			<select
				class="rounded-md border border-surface bg-paper px-2 py-1 text-ink focus-visible:outline-2 focus-visible:outline-accent"
				bind:value={layout}
				onchange={() => saveLayout(layout)}
			>
				{#each Object.values(LAYOUTS) as option (option.id)}
					<option value={option.id}>{option.name}</option>
				{/each}
			</select>
		</label>
	</header>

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
			<p class="text-center text-xs text-muted">
				Start typing to begin · <kbd class="font-mono">tab</kbd> new words ·
				<kbd class="font-mono">esc</kbd> unfocus
			</p>
		{/if}
	</main>
</div>
