<script lang="ts">
	/** A small dot that pulses once per target keystroke; it holds still under reduced motion. */
	let { intervalMs, push = false }: { intervalMs: number; push?: boolean } = $props();
</script>

<span class="beat" class:push style:animation-duration="{intervalMs}ms" aria-hidden="true"></span>

<style>
	.beat {
		display: inline-block;
		flex: none;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--color-subtle);
		animation: beat linear infinite;
	}

	.beat.push {
		background: var(--color-accent);
	}

	@keyframes beat {
		0% {
			transform: scale(1.35);
			opacity: 1;
		}
		60%,
		100% {
			transform: scale(0.8);
			opacity: 0.45;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.beat {
			animation: none;
		}
	}
</style>
