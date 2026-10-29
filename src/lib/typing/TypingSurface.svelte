<script lang="ts">
	import { onMount } from 'svelte';
	import type { TypingTest } from './test.svelte';

	let { test }: { test: TypingTest } = $props();

	let input: HTMLInputElement;
	let lines: HTMLDivElement;
	/** Live collection of rendered characters, indexed like `test.chars`. */
	let charEls: HTMLCollectionOf<Element> | undefined;

	let focused = $state(false);
	let caret = $state({ x: 0, y: 0 });
	let scroll = $state(0);
	let layoutVersion = $state(0);

	/** Groups characters into words, each keeping its trailing space, so lines wrap between words. */
	const words = $derived.by(() => {
		const groups: { start: number; chars: readonly string[] }[] = [];
		let start = 0;
		test.chars.forEach((char, i) => {
			if (char === ' ' || i === test.chars.length - 1) {
				groups.push({ start, chars: test.chars.slice(start, i + 1) });
				start = i + 1;
			}
		});
		return groups;
	});

	onMount(() => {
		charEls = lines.getElementsByClassName('char');
		input.focus();
	});

	// Move the caret to the current character and keep its line second of three.
	$effect(() => {
		void layoutVersion;
		const { cursor, chars } = test;
		const first = charEls?.[0] as HTMLElement | undefined;
		const target = charEls?.[Math.min(cursor, chars.length - 1)] as HTMLElement | undefined;
		if (!first || !target) return;

		const lineHeight = parseFloat(getComputedStyle(lines).lineHeight);
		const atEnd = cursor >= chars.length;
		caret = {
			x: target.offsetLeft + (atEnd ? target.offsetWidth : 0),
			y: target.offsetTop
		};
		const line = Math.round((target.offsetTop - first.offsetTop) / lineHeight);
		scroll = Math.max(0, line - 1) * lineHeight;
	});

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Tab') {
			e.preventDefault();
			test.restart();
			return;
		}
		if (e.key === 'Escape') {
			input.blur();
			return;
		}
		// Dead keys and IME composition arrive through `compositionend` and `input` instead.
		if (e.isComposing || e.key === 'Dead' || e.key === 'Process') return;

		if (e.key === 'Backspace') {
			e.preventDefault();
			test.backspace(e.code, e.timeStamp, e.ctrlKey || e.altKey || e.metaKey);
			return;
		}
		// Leave browser shortcuts alone; AltGr reports as Ctrl+Alt, so let that through.
		if (e.metaKey || (e.ctrlKey && !e.altKey)) return;

		if ([...e.key].length === 1) {
			e.preventDefault();
			test.type(e.key, e.code, e.timeStamp);
		}
	}

	function oninput(e: Event) {
		const event = e as InputEvent;
		if (event.inputType === 'insertText' && event.data) {
			for (const char of event.data) test.type(char, '', event.timeStamp);
		}
		if (!event.isComposing) input.value = '';
	}

	function oncompositionend(e: CompositionEvent) {
		for (const char of e.data) test.type(char, '', e.timeStamp);
		input.value = '';
	}

	function focusFromAnywhere(e: KeyboardEvent) {
		if (focused || e.key === 'Tab' || e.key === 'Escape' || e.metaKey || e.ctrlKey) return;
		const target = e.target as HTMLElement | null;
		if (target?.closest('input, select, textarea, button, a, [contenteditable]')) return;
		e.preventDefault();
		input.focus();
	}
</script>

<svelte:window onkeydown={focusFromAnywhere} onresize={() => layoutVersion++} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="relative cursor-text" onclick={() => input.focus()}>
	<input
		bind:this={input}
		class="absolute inset-0 h-full w-full cursor-text opacity-0"
		aria-label="Typing test: type the words shown"
		autocomplete="off"
		autocapitalize="off"
		spellcheck="false"
		{onkeydown}
		{oninput}
		{oncompositionend}
		onfocus={() => (focused = true)}
		onblur={() => (focused = false)}
	/>

	<div class="viewport font-mono" class:unfocused={!focused} aria-hidden="true">
		<div class="lines" bind:this={lines} style:transform="translateY({-scroll}px)">
			{#each words as word (word.start)}
				<span class="word">
					{#each word.chars as char, j (j)}
						{@const i = word.start + j}
						<span class="char {test.states[i]}" class:space={char === ' '}>{char}</span>
					{/each}
				</span>
			{/each}
			<span
				class="caret"
				class:blink={test.phase === 'ready'}
				style:transform="translate({caret.x}px, {caret.y}px)"
			></span>
		</div>
	</div>

	{#if !focused}
		<div
			class="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-subtle"
		>
			Click here or press any key to focus
		</div>
	{/if}
</div>

<style>
	.viewport {
		--line: 1.75em;
		font-size: clamp(1.25rem, 3.2vw, 1.75rem);
		height: calc(var(--line) * 3);
		overflow: hidden;
		transition: filter 150ms;
	}

	.viewport.unfocused {
		filter: blur(4px);
		opacity: 0.6;
	}

	.lines {
		position: relative;
		line-height: var(--line);
		transition: transform 120ms ease-out;
	}

	.word {
		display: inline-block;
		white-space: pre;
	}

	.char {
		color: var(--color-muted);
	}

	.char.correct {
		color: var(--color-ink);
	}

	/* Errors use a tinted background as well as colour, so they don't rely on hue alone. */
	.char.error {
		color: var(--color-error);
		background: color-mix(in srgb, var(--color-error) 16%, transparent);
		border-radius: 2px;
	}

	.char.corrected {
		color: var(--color-ink);
		text-decoration: underline dotted var(--color-accent);
		text-underline-offset: 0.25em;
	}

	.caret {
		position: absolute;
		top: 0;
		left: 0;
		width: 2px;
		height: 1.2em;
		margin-top: calc((var(--line) - 1.2em) / 2);
		margin-left: -1px;
		border-radius: 1px;
		background: var(--color-accent);
		transition: transform 80ms ease-out;
	}

	.caret.blink {
		animation: blink 1s step-end infinite;
	}

	@keyframes blink {
		50% {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.lines,
		.caret {
			transition: none;
		}

		.caret.blink {
			animation: none;
		}
	}
</style>
