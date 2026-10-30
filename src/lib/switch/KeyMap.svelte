<script lang="ts">
	import type { Layout } from '#lib/engine/index.ts';
	import { KEYBOARD_ROWS, KEYBOARD_UNITS } from '#lib/xray/keyboard.ts';

	let {
		layout,
		unlocked,
		fresh
	}: {
		layout: Layout;
		/** Letters the lessons use so far. */
		unlocked: readonly string[];
		/** Letters introduced today. */
		fresh: readonly string[];
	} = $props();

	const stateOf = (label: string) =>
		fresh.includes(label) ? 'fresh' : unlocked.includes(label) ? 'unlocked' : 'locked';
</script>

<div class="keyboard" style:--units={KEYBOARD_UNITS} aria-hidden="true">
	{#each KEYBOARD_ROWS[layout.form] as row, r (r)}
		<div class="row">
			{#each row as slot, s (s)}
				{@const label =
					slot.code && slot.code !== 'Space' ? (layout.labels.get(slot.code) ?? '') : ''}
				<div class="slot" style:--w={slot.w}>
					{#if !slot.gap}
						<div class="key {/^[a-z]$/.test(label) ? stateOf(label) : 'other'}">{label}</div>
					{/if}
				</div>
			{/each}
		</div>
	{/each}
</div>
<p class="sr-only">
	Letters unlocked so far: {unlocked.join(', ')}.{fresh.length
		? ` New today: ${fresh.join(', ')}.`
		: ''}
</p>

<style>
	.keyboard {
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
		color: var(--color-muted);
	}

	.key.unlocked {
		background: var(--color-surface);
		color: var(--color-ink);
		font-weight: 600;
	}

	.key.fresh {
		background: var(--color-accent);
		color: var(--color-paper);
		font-weight: 600;
	}

	.key.other {
		opacity: 0.5;
	}
</style>
