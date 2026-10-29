<script lang="ts">
	import { KEY_ROWS, type KeyStat, type Layout } from '#lib/engine/index.ts';
	import {
		ERROR_LEGEND,
		SPEED_LEGEND,
		errorBin,
		formatPercent as pct,
		speedBin,
		type Bin
	} from './scales.ts';

	let {
		keys,
		layout,
		baselineMs
	}: { keys: readonly KeyStat[]; layout: Layout; baselineMs: number } = $props();

	type View = 'speed' | 'errors';
	interface KeySlot {
		code?: string;
		/** Width in key units. */
		w: number;
		/** Empty space rather than a key outline. */
		gap?: boolean;
	}

	const unit = (codes: readonly string[]): KeySlot[] => codes.map((code) => ({ code, w: 1 }));

	// ANSI geometry; keys without a code (Tab, Shift…) are drawn as outlines for context.
	const ROWS: readonly (readonly KeySlot[])[] = [
		[...unit(KEY_ROWS[0]), { w: 2 }],
		[{ w: 1.5 }, ...unit(KEY_ROWS[1].slice(0, -1)), { code: 'Backslash', w: 1.5 }],
		[{ w: 1.75 }, ...unit(KEY_ROWS[2]), { w: 2.25 }],
		[{ w: 2.25 }, ...unit(KEY_ROWS[3]), { w: 2.75 }],
		[
			{ w: 3.75, gap: true },
			{ code: 'Space', w: 6.25 }
		]
	];

	let view = $state<View>('speed');
	let active = $state<{ stat: KeyStat; label: string; x: number; y: number } | null>(null);
	let width = $state(0);

	const byCode = $derived(new Map(keys.map((k) => [k.code, k])));
	const legend = $derived(view === 'speed' ? SPEED_LEGEND : ERROR_LEGEND);
	const tableRows = $derived(
		[...keys].sort((a, b) => b.ratio - a.ratio).map((k) => ({ ...k, label: labelFor(k.code) }))
	);

	function labelFor(code: string): string {
		return code === 'Space' ? 'space' : (layout.labels.get(code) ?? '');
	}

	function binFor(stat: KeyStat | undefined): Bin | null {
		if (!stat) return null;
		if (view === 'speed') return stat.samples ? speedBin(stat.ratio) : null;
		return errorBin(stat.errorRate);
	}

	function describe(stat: KeyStat, label: string): string {
		const speed = stat.samples
			? `${Math.round(stat.meanMs)} ms on average, ${stat.ratio.toFixed(2)}× your typical time`
			: 'not enough clean keystrokes to time';
		return `${label}: ${speed}; ${stat.errors} of ${stat.presses} presses wrong`;
	}

	function show(event: Event, stat: KeyStat | undefined, label: string) {
		if (!stat) return;
		const el = event.currentTarget as HTMLElement;
		active = { stat, label, x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop };
	}
</script>

<section class="flex flex-col gap-4">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<div>
			<h2 class="text-lg font-semibold">Your keyboard</h2>
			<p class="text-sm text-subtle">
				{view === 'speed'
					? `Time to reach each key, compared with your typical ${Math.round(baselineMs)} ms`
					: 'Share of presses on each key that were wrong'}
			</p>
		</div>
		<div class="flex rounded-md bg-surface p-0.5 text-sm" role="group" aria-label="Heatmap view">
			{#each [['speed', 'Speed'], ['errors', 'Accuracy']] as const as [value, name] (value)}
				<button
					class="rounded px-3 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-accent"
					class:bg-paper={view === value}
					class:font-medium={view === value}
					class:text-subtle={view !== value}
					aria-pressed={view === value}
					onclick={() => (view = value)}>{name}</button
				>
			{/each}
		</div>
	</div>

	<div class="keyboard" bind:clientWidth={width} role="group" aria-label="Keyboard heatmap">
		{#each ROWS as row, r (r)}
			<div class="row">
				{#each row as slot, s (s)}
					{@const stat = slot.code ? byCode.get(slot.code) : undefined}
					{@const bin = binFor(stat)}
					{@const label = slot.code ? labelFor(slot.code) : ''}
					<div class="slot" style:--w={slot.w}>
						{#if slot.gap}
							<!-- spacer -->
						{:else if stat}
							<button
								type="button"
								class="key"
								class:untimed={!bin}
								style:background={bin ? `var(--heat-${view}-${bin.index})` : undefined}
								style:color={bin ? `var(--heat-${view}-${bin.index}-ink)` : undefined}
								aria-label={describe(stat, label)}
								onpointerenter={(e) => show(e, stat, label)}
								onpointerleave={() => (active = null)}
								onfocus={(e) => show(e, stat, label)}
								onblur={() => (active = null)}>{label}</button
							>
						{:else}
							<div class="key blank" aria-hidden="true">{label}</div>
						{/if}
					</div>
				{/each}
			</div>
		{/each}

		{#if active}
			{@const { stat, label } = active}
			<div
				class="tooltip"
				style:left="{Math.min(Math.max(active.x, 96), width - 96)}px"
				style:top="{active.y}px"
				role="tooltip"
			>
				<p class="font-mono text-sm font-semibold">{label}</p>
				{#if view === 'speed'}
					<p>
						<strong>{stat.samples ? `${Math.round(stat.meanMs)} ms` : 'Not timed'}</strong>
						{#if stat.samples}<span class="text-subtle">
								· {stat.ratio.toFixed(2)}× typical</span
							>{/if}
					</p>
					<p class="text-subtle">{pct(stat.errorRate)} wrong · {stat.presses} presses</p>
				{:else}
					<p>
						<strong>{pct(stat.errorRate)} wrong</strong>
						<span class="text-subtle"> · {stat.errors} of {stat.presses}</span>
					</p>
					{#if stat.samples}<p class="text-subtle">{Math.round(stat.meanMs)} ms on average</p>{/if}
				{/if}
			</div>
		{/if}
	</div>

	<ul class="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-subtle" aria-label="Colour key">
		{#each legend as item (item.index)}
			<li class="flex items-center gap-1.5">
				<span class="swatch" style:background="var(--heat-{view}-{item.index})"></span>
				{item.label}
			</li>
		{/each}
		<li class="flex items-center gap-1.5">
			<span class="swatch untimed"></span>
			{view === 'speed' ? 'Not enough data' : 'Not typed'}
		</li>
	</ul>

	<details class="text-sm">
		<summary class="cursor-pointer text-subtle hover:text-ink">Show as a table</summary>
		<div class="mt-3 max-h-80 overflow-auto rounded-md border border-(--hairline)">
			<table class="w-full text-left tabular-nums">
				<thead class="sticky top-0 bg-paper text-xs text-subtle">
					<tr>
						<th class="px-3 py-2 font-medium">Key</th>
						<th class="px-3 py-2 text-right font-medium">Average time</th>
						<th class="px-3 py-2 text-right font-medium">vs typical</th>
						<th class="px-3 py-2 text-right font-medium">Presses</th>
						<th class="px-3 py-2 text-right font-medium">Wrong</th>
					</tr>
				</thead>
				<tbody>
					{#each tableRows as row (row.code)}
						<tr class="border-t border-(--hairline)">
							<td class="px-3 py-1.5 font-mono">{row.label}</td>
							<td class="px-3 py-1.5 text-right"
								>{row.samples ? `${Math.round(row.meanMs)} ms` : '—'}</td
							>
							<td class="px-3 py-1.5 text-right"
								>{row.samples ? `${row.ratio.toFixed(2)}×` : '—'}</td
							>
							<td class="px-3 py-1.5 text-right">{row.presses}</td>
							<td class="px-3 py-1.5 text-right">{pct(row.errorRate)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</details>
</section>

<style>
	.keyboard {
		position: relative;
		container-type: inline-size;
		display: flex;
		flex-direction: column;
	}

	.row {
		display: flex;
	}

	.slot {
		flex: 0 0 calc(var(--w) * 100% / 15);
		height: calc(100cqw / 15);
		padding: 2px;
	}

	.key {
		display: flex;
		width: 100%;
		height: 100%;
		align-items: center;
		justify-content: center;
		border-radius: 6px;
		font-family: var(--font-mono);
		font-size: max(10px, calc(100cqw / 15 * 0.36));
		box-shadow: inset 0 0 0 1px var(--hairline);
		transition: filter 100ms;
	}

	button.key:hover,
	button.key:focus-visible {
		filter: brightness(1.08);
		outline: 2px solid var(--color-ink);
		outline-offset: 1px;
	}

	.key.blank,
	.key.untimed {
		color: var(--color-muted);
	}

	.tooltip {
		position: absolute;
		z-index: 10;
		width: 11rem;
		transform: translate(-50%, calc(-100% - 8px));
		padding: 0.5rem 0.75rem;
		border-radius: 8px;
		background: var(--color-paper);
		box-shadow:
			0 0 0 1px var(--hairline),
			0 6px 20px rgb(0 0 0 / 0.12);
		font-size: 0.8125rem;
		line-height: 1.4;
		pointer-events: none;
	}

	.swatch {
		width: 0.875rem;
		height: 0.875rem;
		border-radius: 3px;
		box-shadow: inset 0 0 0 1px var(--hairline);
	}
</style>
