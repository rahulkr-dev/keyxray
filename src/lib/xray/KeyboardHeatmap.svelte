<script lang="ts">
	import { LAYOUTS, type KeyStat, type Layout, type LayoutId } from '#lib/engine/index.ts';
	import { KEYBOARD_ROWS, KEYBOARD_UNITS, trimToTyped } from './keyboard.ts';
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
		layoutDetected,
		onlayoutchange,
		baselineMs
	}: {
		keys: readonly KeyStat[];
		layout: Layout;
		layoutDetected: boolean;
		onlayoutchange: (id: LayoutId) => void;
		baselineMs: number;
	} = $props();

	const COMPACT_BELOW_PX = 560;

	type View = 'speed' | 'errors';
	let view = $state<View>('speed');
	let active = $state<{ stat: KeyStat; label: string; x: number; y: number } | null>(null);
	let width = $state(0);

	const byCode = $derived(new Map(keys.map((k) => [k.code, k])));
	const typed = (code: string) => (byCode.get(code)?.presses ?? 0) > 0;
	// Narrow screens show only the keys typed, or they would be too small to read or tap.
	// Otherwise the number row goes when unused, as it is in a test of plain words.
	const drawing = $derived.by(() => {
		const rows = KEYBOARD_ROWS[layout.form];
		if (width > 0 && width < COMPACT_BELOW_PX) return trimToTyped(rows, typed);
		const numbersTyped = rows[0].some((slot) => slot.code && typed(slot.code));
		return { rows: numbersTyped ? rows : rows.slice(1), units: KEYBOARD_UNITS };
	});
	const tableRows = $derived(
		[...keys].sort((a, b) => b.ratio - a.ratio).map((k) => ({ ...k, label: labelFor(k.code) }))
	);

	function labelFor(code: string): string {
		return code === 'Space' ? 'space' : (layout.labels.get(code) ?? '');
	}

	function binFor(stat: KeyStat | undefined): Bin | null {
		if (!stat) return null;
		if (view === 'speed') return stat.samples ? speedBin(stat.ratio) : null;
		return errorBin(stat.errorRate, stat.errors);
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

	<div
		class="keyboard"
		style:--units={drawing.units}
		bind:clientWidth={width}
		role="group"
		aria-label="Keyboard heatmap"
	>
		{#each drawing.rows as row, r (r)}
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

	<ul
		class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-subtle"
		aria-label="Colour key"
	>
		{#if view === 'speed'}
			<li class="flex items-center gap-1.5">
				<span aria-hidden="true">Faster</span>
				<ul class="flex gap-0.5">
					{#each SPEED_LEGEND as item (item.index)}
						<li class="flex" title={item.label}>
							<span class="swatch" style:background="var(--heat-speed-{item.index})"></span>
							<span class="sr-only">{item.label}</span>
						</li>
					{/each}
				</ul>
				<span aria-hidden="true">Slower</span>
			</li>
		{:else}
			{#each ERROR_LEGEND as item (item.index)}
				<li class="flex items-center gap-1.5">
					<span class="swatch" style:background="var(--heat-errors-{item.index})"></span>
					{item.label}
				</li>
			{/each}
		{/if}
		<li class="flex items-center gap-1.5">
			<span class="swatch untimed"></span>
			{view === 'speed' ? 'Not enough data' : 'Not typed'}
		</li>
	</ul>

	<div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
		<label class="flex items-center gap-1.5">
			Keyboard layout
			<select
				class="rounded border border-surface bg-paper px-1.5 py-0.5 text-ink focus-visible:outline-2 focus-visible:outline-accent"
				value={layout.id}
				onchange={(e) => onlayoutchange(e.currentTarget.value as LayoutId)}
			>
				{#each Object.values(LAYOUTS) as option (option.id)}
					<option value={option.id}>{option.name}</option>
				{/each}
			</select>
		</label>
		<span
			>{layoutDetected
				? 'Detected from your typing.'
				: 'Change it if that’s not your keyboard.'}</span
		>
	</div>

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
		flex: 0 0 calc(var(--w) * 100% / var(--units));
		height: calc(100cqw / var(--units));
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
		font-size: max(10px, calc(100cqw / var(--units) * 0.36));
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
