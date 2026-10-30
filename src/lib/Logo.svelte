<script lang="ts">
	import { BRAND_NAME } from '#lib/brand.ts';
	import { LOCKUP, MARK, MARK_WEIGHTS, WORDMARK, WORDMARK_STROKE } from '#lib/logo.ts';

	/** Height in pixels; the width follows. */
	let { height = 30 }: { height?: number } = $props();

	const id = $props.id();
	const { cap, dish, stem, beamY } = MARK;
	const weights = MARK_WEIGHTS.full;
</script>

<svg
	class="logo"
	{height}
	width={(height * LOCKUP.width) / LOCKUP.height}
	viewBox="0 0 {LOCKUP.width} {LOCKUP.height}"
	role="img"
	aria-label={BRAND_NAME}
>
	<g transform="translate(0 {LOCKUP.markY}) scale({LOCKUP.markScale})">
		<rect class="cap" x={cap.x} y={cap.y} width={cap.size} height={cap.size} rx={cap.radius} />
		<rect
			class="dish"
			x={dish.x}
			y={dish.y}
			width={dish.width}
			height={dish.height}
			rx={dish.radius}
		/>
		<clipPath id="{id}-above"><rect width="64" height={beamY} /></clipPath>
		<rect
			class="see-through"
			x={dish.x}
			y={dish.y}
			width={dish.width}
			height={dish.height}
			rx={dish.radius}
			clip-path="url(#{id}-above)"
		/>
		<path class="scan" d={stem} stroke-width={weights.stem} />
		<path
			class="scan"
			d="M{weights.beamInset} {beamY} H{64 - weights.beamInset}"
			stroke-width={weights.beam}
		/>
	</g>
	<g transform="translate({LOCKUP.wordmarkX} 0)" stroke-width={WORDMARK_STROKE}>
		{#each WORDMARK as letter (letter.x)}
			<path
				class="letter"
				class:accent={letter.accent}
				transform="translate({letter.x} 0)"
				d={letter.d}
			/>
		{/each}
	</g>
</svg>

<style>
	/* Colours match MARK_COLORS in logo.ts. */
	.logo {
		--cap: #26241f;
		--dish: #3d3a33;
		--scan: #e8a35c;
		display: block;
		overflow: visible;
	}

	@media (prefers-color-scheme: dark) {
		.logo {
			--cap: #3a3832;
			--dish: #4d4a42;
		}
	}

	.cap {
		fill: var(--cap);
	}

	.dish {
		fill: var(--dish);
	}

	.see-through {
		fill: var(--scan);
		opacity: 0.22;
	}

	.scan,
	.letter {
		fill: none;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.scan {
		stroke: var(--scan);
	}

	.letter {
		stroke: var(--color-ink);
	}

	.letter.accent {
		stroke: var(--color-accent);
	}
</style>
