<script lang="ts">
	import type { Finger, FingerStat } from '#lib/engine/index.ts';

	let { fingers }: { fingers: readonly FingerStat[] } = $props();

	const SHORT_NAMES: Record<Finger, string> = {
		'L-pinky': 'Left pinky',
		'L-ring': 'Left ring',
		'L-middle': 'Left middle',
		'L-index': 'Left index',
		thumb: 'Thumbs',
		'R-index': 'Right index',
		'R-middle': 'Right middle',
		'R-ring': 'Right ring',
		'R-pinky': 'Right pinky'
	};

	// Leave room after the longest bar for its label.
	const scaleMax = $derived(Math.max(1, ...fingers.map((f) => f.errors)) * 1.6);
	const total = $derived(fingers.reduce((sum, f) => sum + f.errors, 0));
</script>

<section class="flex flex-col gap-4">
	<div>
		<h2 class="text-lg font-semibold">Mistakes by finger</h2>
		<p class="text-sm text-subtle">
			{total
				? `Where your ${total} ${total === 1 ? 'mistake' : 'mistakes'} landed, by the finger that should type the key`
				: 'No mistakes in this test'}
		</p>
	</div>

	<ul class="flex flex-col gap-1.5">
		{#each fingers as finger (finger.finger)}
			<li class="grid grid-cols-[6.5rem_1fr] items-center gap-3 text-sm">
				<span class="text-subtle">{SHORT_NAMES[finger.finger]}</span>
				<div class="flex h-5 items-center">
					{#if finger.errors}
						<span class="bar" style:width="{(finger.errors / scaleMax) * 100}%"></span>
						<span class="ml-2 whitespace-nowrap">
							{finger.errors}
							<span class="text-xs text-muted"
								>· {Math.round(finger.errorRate * 100)}% of its presses</span
							>
						</span>
					{:else}
						<span class="text-muted">{finger.presses ? '0' : '—'}</span>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
</section>

<style>
	.bar {
		height: 12px;
		border-radius: 0 4px 4px 0;
		background: var(--heat-errors-3);
	}
</style>
