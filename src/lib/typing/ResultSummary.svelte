<script lang="ts">
	import type { SessionStats } from '#lib/engine/index.ts';

	let { stats, onrestart }: { stats: SessionStats; onrestart: () => void } = $props();

	const details = $derived([
		{
			label: 'True WPM',
			value: Math.round(stats.trueWpm),
			hint: 'Only first-try characters count'
		},
		{
			label: 'Accuracy',
			value: `${Math.round(stats.accuracy * 100)}%`,
			hint: 'Keystrokes right when typed'
		},
		{ label: 'Raw WPM', value: Math.round(stats.rawWpm), hint: 'Every keystroke, right or wrong' },
		{
			label: 'Lost to corrections',
			value: `${(stats.correctionMs / 1000).toFixed(1)}s`,
			hint: 'Wrong keys, backspaces and retyping'
		}
	]);
</script>

<section class="flex flex-col items-center gap-10" aria-live="polite">
	<div class="text-center">
		<p class="text-sm tracking-wide text-subtle uppercase">Words per minute</p>
		<p class="font-mono text-7xl font-semibold text-accent tabular-nums sm:text-8xl">
			{Math.round(stats.wpm)}
		</p>
	</div>

	<dl
		class="grid w-full max-w-2xl grid-cols-2 gap-px overflow-hidden rounded-lg bg-surface sm:grid-cols-4"
	>
		{#each details as item (item.label)}
			<div class="flex flex-col gap-1 bg-paper p-4">
				<dt class="text-xs text-subtle">{item.label}</dt>
				<dd class="font-mono text-2xl tabular-nums">{item.value}</dd>
				<dd class="text-xs text-muted">{item.hint}</dd>
			</div>
		{/each}
	</dl>

	<div class="flex flex-col items-center gap-2">
		<button
			class="rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			onclick={onrestart}
		>
			Try again
		</button>
		<p class="text-xs text-muted">or press <kbd class="font-mono">tab</kbd></p>
	</div>
</section>
