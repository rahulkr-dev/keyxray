<script lang="ts">
	import type { ProgressDay } from './history.ts';

	let { days }: { days: readonly ProgressDay[] } = $props();

	const HEIGHT = 220;
	const MARGIN = { top: 16, right: 64, bottom: 28, left: 40 };

	let width = $state(0);
	let active = $state<number | null>(null);

	const formatDay = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format;
	const pct = (value: number) => `${Math.round(value * 100)}%`;

	const plotWidth = $derived(Math.max(0, width - MARGIN.left - MARGIN.right));
	const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;

	/** A y range with some air around the data, on round numbers, starting no lower than 0. */
	const yScale = $derived.by(() => {
		const values = days.map((d) => d.wpm);
		const step = Math.max(...values) - Math.min(...values) > 40 ? 20 : 10;
		const lo = Math.max(0, Math.floor((Math.min(...values) - 5) / step) * step);
		const hi = Math.ceil((Math.max(...values) + 5) / step) * step;
		const ticks = Array.from({ length: (hi - lo) / step + 1 }, (_, i) => lo + i * step);
		return { lo, hi, ticks };
	});

	const x = (i: number) => {
		if (days.length === 1) return MARGIN.left + plotWidth / 2;
		const first = days[0].day;
		const span = days.at(-1)!.day - first;
		return MARGIN.left + ((days[i].day - first) / span) * plotWidth;
	};
	const y = (wpm: number) =>
		MARGIN.top + (1 - (wpm - yScale.lo) / (yScale.hi - yScale.lo)) * plotHeight;

	const path = $derived(
		days.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.wpm).toFixed(1)}`).join(' ')
	);

	/** Snaps the pointer to the nearest day, so readers aim at a date rather than a dot. */
	function onpointermove(e: PointerEvent) {
		const left = (e.currentTarget as SVGElement).getBoundingClientRect().left;
		const px = e.clientX - left;
		let nearest = 0;
		days.forEach((_, i) => {
			if (Math.abs(x(i) - px) < Math.abs(x(nearest) - px)) nearest = i;
		});
		active = nearest;
	}

	function onkeydown(e: KeyboardEvent) {
		const last = days.length - 1;
		const moves: Record<string, number> = {
			ArrowLeft: Math.max(0, (active ?? last) - 1),
			ArrowRight: Math.min(last, (active ?? last) + 1),
			Home: 0,
			End: last
		};
		if (e.key in moves) {
			e.preventDefault();
			active = moves[e.key];
		} else if (e.key === 'Escape') {
			active = null;
		}
	}

	const describe = (d: ProgressDay) =>
		`${formatDay(d.day)}: ${Math.round(d.wpm)} words per minute, ${pct(d.accuracy)} accuracy, ${d.tests} ${d.tests === 1 ? 'test' : 'tests'}`;
</script>

<div class="flex flex-col gap-3">
	<!-- Focusable so keyboard users can step through days with the arrow keys; the table holds the same data. -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
	<div
		class="chart"
		bind:clientWidth={width}
		tabindex="0"
		role="group"
		aria-label="Words per minute by day. Use the arrow keys to step through the days."
		{onkeydown}
		onfocus={() => (active ??= days.length - 1)}
		onblur={() => (active = null)}
	>
		{#if width}
			<svg
				{width}
				height={HEIGHT}
				aria-hidden="true"
				{onpointermove}
				onpointerleave={() => (active = null)}
			>
				{#each yScale.ticks as tick (tick)}
					<line class="grid" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} />
					<text class="tick" x={MARGIN.left - 8} y={y(tick)} text-anchor="end" dy="0.32em"
						>{tick}</text
					>
				{/each}

				<text
					class="tick"
					x={x(0)}
					y={HEIGHT - 6}
					text-anchor={days.length > 1 ? 'start' : 'middle'}>{formatDay(days[0].day)}</text
				>
				{#if days.length > 1}
					<text class="tick" x={x(days.length - 1)} y={HEIGHT - 6} text-anchor="end"
						>{formatDay(days.at(-1)!.day)}</text
					>
				{/if}

				{#if active !== null}
					<line
						class="crosshair"
						x1={x(active)}
						x2={x(active)}
						y1={MARGIN.top}
						y2={MARGIN.top + plotHeight}
					/>
				{/if}

				<path class="line" d={path} />
				{#each days as d, i (d.day)}
					<circle class="dot" cx={x(i)} cy={y(d.wpm)} r={i === active ? 6 : 4} />
				{/each}

				<text class="end-label" x={x(days.length - 1) + 10} y={y(days.at(-1)!.wpm)} dy="0.32em"
					>{Math.round(days.at(-1)!.wpm)} wpm</text
				>
			</svg>

			{#if active !== null}
				{@const d = days[active]}
				<div
					class="tooltip"
					style:left="{Math.min(Math.max(x(active), 80), width - 80)}px"
					style:top="{y(d.wpm)}px"
				>
					<p class="font-semibold">{Math.round(d.wpm)} wpm</p>
					<p class="text-xs text-subtle">
						{formatDay(d.day)} · {pct(d.accuracy)} accuracy · {d.tests}
						{d.tests === 1 ? 'test' : 'tests'}
					</p>
				</div>
			{/if}
		{/if}
		<p class="sr-only" aria-live="polite">{active !== null ? describe(days[active]) : ''}</p>
	</div>

	<details class="text-sm">
		<summary class="cursor-pointer text-subtle hover:text-ink">Show as a table</summary>
		<div class="mt-3 max-h-80 overflow-auto rounded-md border border-(--hairline)">
			<table class="w-full text-left tabular-nums">
				<thead class="sticky top-0 bg-paper text-xs text-subtle">
					<tr>
						<th class="px-3 py-2 font-medium">Day</th>
						<th class="px-3 py-2 text-right font-medium">Tests</th>
						<th class="px-3 py-2 text-right font-medium">WPM</th>
						<th class="px-3 py-2 text-right font-medium">True WPM</th>
						<th class="px-3 py-2 text-right font-medium">Accuracy</th>
					</tr>
				</thead>
				<tbody>
					{#each [...days].reverse() as d (d.day)}
						<tr class="border-t border-(--hairline)">
							<td class="px-3 py-1.5">{formatDay(d.day)}</td>
							<td class="px-3 py-1.5 text-right">{d.tests}</td>
							<td class="px-3 py-1.5 text-right">{Math.round(d.wpm)}</td>
							<td class="px-3 py-1.5 text-right">{Math.round(d.trueWpm)}</td>
							<td class="px-3 py-1.5 text-right">{pct(d.accuracy)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</details>
</div>

<style>
	.chart {
		position: relative;
		border-radius: 0.5rem;
	}

	.chart:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: 4px;
	}

	svg {
		display: block;
		overflow: visible;
	}

	.grid {
		stroke: var(--hairline);
		stroke-width: 1;
	}

	.crosshair {
		stroke: var(--color-muted);
		stroke-width: 1;
	}

	.tick {
		fill: var(--color-muted);
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
	}

	.end-label {
		fill: var(--color-ink);
		font-size: 0.8125rem;
		font-weight: 600;
	}

	.line {
		fill: none;
		stroke: var(--color-accent);
		stroke-width: 2;
		stroke-linejoin: round;
		stroke-linecap: round;
	}

	.dot {
		fill: var(--color-accent);
		stroke: var(--color-paper);
		stroke-width: 2;
	}

	.tooltip {
		position: absolute;
		z-index: 10;
		transform: translate(-50%, calc(-100% - 14px));
		padding: 0.5rem 0.75rem;
		border-radius: 8px;
		background: var(--color-paper);
		box-shadow:
			0 0 0 1px var(--hairline),
			0 6px 20px rgb(0 0 0 / 0.12);
		white-space: nowrap;
		pointer-events: none;
	}
</style>
