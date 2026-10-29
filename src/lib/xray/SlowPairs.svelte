<script lang="ts">
	import type { PairStat } from '#lib/engine/index.ts';
	import { speedBin } from './scales.ts';

	let { pairs, baselineMs }: { pairs: readonly PairStat[]; baselineMs: number } = $props();

	/** Pairs seen only once are too noisy to call slow. */
	const shown = $derived(pairs.filter((p) => p.samples >= 2).slice(0, 5));
	// Leave room after the longest bar for its label.
	const scaleMax = $derived(Math.max(baselineMs, ...shown.map((p) => p.meanMs)) * 1.45);
	const at = (ms: number) => `${(ms / scaleMax) * 100}%`;
</script>

<section class="flex flex-col gap-4">
	<div>
		<h2 class="text-lg font-semibold">Slowest letter pairs</h2>
		<p class="text-sm text-subtle">Average time from the first letter to the second</p>
	</div>

	{#if shown.length}
		<ul class="flex flex-col gap-2.5">
			{#each shown as pair (pair.pair)}
				{@const bin = speedBin(pair.ratio)}
				<li class="grid grid-cols-[2.5rem_1fr] items-center gap-3">
					<span class="font-mono text-sm">{pair.pair}</span>
					<div class="track">
						<span class="baseline" style:left={at(baselineMs)}></span>
						<span
							class="bar"
							style:width={at(pair.meanMs)}
							style:background="var(--heat-speed-{bin.index})"
						></span>
						<span class="ml-2 text-sm whitespace-nowrap">
							{Math.round(pair.meanMs)} ms
							<span class="text-xs text-muted">· {(pair.meanMs / baselineMs).toFixed(1)}×</span>
						</span>
					</div>
				</li>
			{/each}
		</ul>
		<p class="flex items-center gap-2 text-xs text-muted">
			<span class="inline-block h-3 w-px bg-subtle"></span>
			Your typical keystroke, {Math.round(baselineMs)} ms
		</p>
	{:else}
		<p class="text-sm text-subtle">No letter pair came up often enough to time reliably.</p>
	{/if}
</section>

<style>
	.track {
		position: relative;
		display: flex;
		align-items: center;
		height: 1.25rem;
	}

	.bar {
		height: 12px;
		min-width: 2px;
		border-radius: 0 4px 4px 0;
	}

	.baseline {
		position: absolute;
		top: -3px;
		bottom: -3px;
		width: 1px;
		background: var(--color-subtle);
	}
</style>
