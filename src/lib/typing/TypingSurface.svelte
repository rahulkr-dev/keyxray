<script lang="ts">
	import { onMount } from 'svelte';
	import type { Layout } from '#lib/engine/index.ts';
	import type { TypingTest } from './test.svelte';

	let {
		test,
		variant = 'lines',
		paragraphStarts = [0],
		label = 'Typing test: type the words shown',
		ghost = null,
		wordTitle,
		remap
	}: {
		test: TypingTest;
		/**
		 * `lines`: a three-line window that scrolls itself, for the timed test.
		 * `page`: the whole passage set as paragraphs, with the page scrolling to follow.
		 * `code`: lines kept as written, in monospace; Enter types the newlines.
		 */
		variant?: 'lines' | 'page' | 'code';
		/** Character indices where paragraphs begin (page variant). */
		paragraphStarts?: readonly number[];
		label?: string;
		/** Where a replayed run's cursor is, drawn as a second, quieter caret. */
		ghost?: number | null;
		/** A tooltip for each word, such as its translation, shown on hover. */
		wordTitle?: (word: string) => string | undefined;
		/**
		 * Types each physical key as this layout would, whatever the computer is set to,
		 * so a new layout can be learned before switching to it.
		 */
		remap?: Layout;
	} = $props();

	let input: HTMLInputElement;
	let lines: HTMLDivElement;
	/** Live collection of rendered characters, indexed like `test.chars`. */
	let charEls: HTMLCollectionOf<Element> | undefined;

	let focused = $state(false);
	let caret = $state({ x: 0, y: 0 });
	let ghostCaret = $state<{ x: number; y: number } | null>(null);
	let scroll = $state(0);
	let layoutVersion = $state(0);

	/**
	 * Groups characters into words, each keeping its trailing space so lines wrap
	 * between words, and words into paragraphs.
	 */
	/** For code: each line with the newline that ends it, so every character has an element. */
	const codeLines = $derived.by(() => {
		if (variant !== 'code') return [];
		const result: { start: number; chars: readonly string[] }[] = [];
		let start = 0;
		test.chars.forEach((char, i) => {
			if (char === '\n' || i === test.chars.length - 1) {
				result.push({ start, chars: test.chars.slice(start, i + 1) });
				start = i + 1;
			}
		});
		return result;
	});

	const paragraphs = $derived.by(() => {
		if (variant === 'code') return [];
		const starts = new Set(paragraphStarts);
		const result: { start: number; chars: readonly string[] }[][] = [];
		let start = 0;
		test.chars.forEach((char, i) => {
			if (char === ' ' || i === test.chars.length - 1) {
				if (starts.has(start) || !result.length) result.push([]);
				result.at(-1)!.push({ start, chars: test.chars.slice(start, i + 1) });
				start = i + 1;
			}
		});
		return result;
	});

	onMount(() => {
		charEls = lines.getElementsByClassName('char');
		focus();
	});

	function focus() {
		input.focus({ preventScroll: true });
	}

	// Move the caret to the current character and keep it in view.
	$effect(() => {
		void layoutVersion;
		const { cursor, chars, phase } = test;
		const first = charEls?.[0] as HTMLElement | undefined;
		const target = charEls?.[Math.min(cursor, chars.length - 1)] as HTMLElement | undefined;
		if (!first || !target) return;

		const atEnd = cursor >= chars.length;
		caret = {
			x: target.offsetLeft + (atEnd ? target.offsetWidth : 0),
			y: target.offsetTop
		};

		if (variant === 'lines') {
			// Keep the current line second of three.
			const lineHeight = parseFloat(getComputedStyle(lines).lineHeight);
			const line = Math.round((target.offsetTop - first.offsetTop) / lineHeight);
			scroll = Math.max(0, line - 1) * lineHeight;
		} else if (phase === 'running') {
			// Scroll the page once the caret drifts out of the comfortable middle band.
			const { top, bottom } = target.getBoundingClientRect();
			if (bottom > innerHeight * 0.7 || top < innerHeight * 0.15) {
				const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
				scrollTo({
					top: scrollY + top - innerHeight * 0.35,
					behavior: reduced ? 'auto' : 'smooth'
				});
			}
		}
	});

	// The ghost caret follows the replay; it never scrolls the text.
	$effect(() => {
		void layoutVersion;
		if (ghost === null) {
			ghostCaret = null;
			return;
		}
		const target = charEls?.[Math.min(ghost, test.chars.length - 1)] as HTMLElement | undefined;
		if (!target) return;
		const atEnd = ghost >= test.chars.length;
		ghostCaret = {
			x: target.offsetLeft + (atEnd ? target.offsetWidth : 0),
			y: target.offsetTop
		};
	});

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Tab') {
			// In the test, Tab means "new words". In a passage it moves focus as usual,
			// so a stray Tab can't throw away a half-typed part.
			if (variant === 'lines') {
				e.preventDefault();
				test.restart();
			}
			return;
		}
		if (e.key === 'Escape') {
			input.blur();
			return;
		}
		// Dead keys and IME composition arrive through `compositionend` and `input` instead.
		if (e.isComposing || e.key === 'Dead' || e.key === 'Process') return;

		if (e.key === 'Enter' && variant === 'code') {
			e.preventDefault();
			test.type('\n', e.code, e.timeStamp);
			return;
		}

		if (e.key === 'Backspace') {
			e.preventDefault();
			test.backspace(e.code, e.timeStamp, e.ctrlKey || e.altKey || e.metaKey);
			return;
		}
		// Leave browser shortcuts alone; AltGr reports as Ctrl+Alt, so let that through.
		if (e.metaKey || (e.ctrlKey && !e.altKey)) return;

		const remapped = remap && !e.altKey ? remap.charAt(e.code, e.shiftKey) : undefined;
		if (remapped) {
			e.preventDefault();
			test.type(remapped, e.code, e.timeStamp);
			return;
		}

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
		if (focused || test.phase === 'finished') return;
		if (e.key === 'Tab' || e.key === 'Escape' || e.key === 'Enter' || e.metaKey || e.ctrlKey)
			return;
		const target = e.target as HTMLElement | null;
		if (target?.closest('input, select, textarea, button, a, summary, [contenteditable]')) return;
		e.preventDefault();
		focus();
	}
</script>

<svelte:window onkeydown={focusFromAnywhere} onresize={() => layoutVersion++} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="relative cursor-text variant-{variant}" onclick={focus}>
	<!-- Kept at the caret so browsers that scroll a focused field into view scroll to the caret. -->
	<input
		bind:this={input}
		class="absolute top-0 left-0 h-[1.2em] w-px opacity-0"
		style:transform="translate({caret.x}px, {caret.y - scroll}px)"
		aria-label={label}
		autocomplete="off"
		autocapitalize="off"
		spellcheck="false"
		{onkeydown}
		{oninput}
		{oncompositionend}
		onfocus={() => (focused = true)}
		onblur={() => (focused = false)}
	/>

	<div class="viewport" class:unfocused={!focused && test.phase !== 'finished'} aria-hidden="true">
		<div class="lines" bind:this={lines} style:transform="translateY({-scroll}px)">
			{#each codeLines as line (line.start)}
				<span class="code-line">
					{#each line.chars as char, j (j)}
						{@const i = line.start + j}
						<span class="char {test.states[i]}" class:newline={char === '\n'}
							>{char === '\n' ? '↵' : char}</span
						>
					{/each}
				</span>
			{/each}
			{#each paragraphs as paragraph (paragraph[0].start)}
				<span class="paragraph">
					{#each paragraph as word (word.start)}
						<span class="word" title={wordTitle?.(word.chars.join('').trim())}>
							{#each word.chars as char, j (j)}
								{@const i = word.start + j}
								<span class="char {test.states[i]}">{char}</span>
							{/each}
						</span>
					{/each}
				</span>
			{/each}
			{#if ghostCaret}
				<span class="caret ghost" style:transform="translate({ghostCaret.x}px, {ghostCaret.y}px)"
				></span>
			{/if}
			<span
				class="caret"
				class:blink={test.phase === 'ready'}
				style:transform="translate({caret.x}px, {caret.y}px)"
			></span>
		</div>
	</div>

	{#if !focused && test.phase !== 'finished'}
		<div class="pointer-events-none absolute inset-0">
			<p class="sticky top-[40vh] py-2 text-center text-sm text-subtle">
				Click here or press any key to {test.phase === 'running' ? 'keep typing' : 'focus'}
			</p>
		</div>
	{/if}
</div>

<style>
	.variant-lines .viewport {
		--line: 1.75em;
		font-family: var(--font-mono);
		font-size: clamp(1.25rem, 3.2vw, 1.75rem);
		height: calc(var(--line) * 3);
		overflow: hidden;
	}

	.variant-code .viewport {
		--line: 1.65em;
		font-family: var(--font-mono);
		font-size: clamp(0.95rem, 2vw, 1.15rem);
	}

	/* Long lines wrap on narrow screens rather than pushing the page sideways. */
	.code-line {
		display: block;
		min-height: var(--line);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		tab-size: 4;
	}

	.char.newline {
		opacity: 0.45;
		font-size: 0.8em;
	}

	/* Indentation skipped on the typist's behalf. */
	.char.auto {
		color: var(--color-muted);
	}

	.variant-page .viewport {
		--line: 1.8em;
		font-family: var(--font-serif);
		font-size: clamp(1.125rem, 2.4vw, 1.375rem);
	}

	.viewport {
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

	.variant-lines .paragraph {
		display: inline;
	}

	.variant-page .paragraph {
		display: block;
		margin-bottom: 1em;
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

	/* The ghost is wider and quieter than the typist's caret, so the two never blur together. */
	.caret.ghost {
		width: 3px;
		margin-left: -1.5px;
		background: var(--color-subtle);
		opacity: 0.55;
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
