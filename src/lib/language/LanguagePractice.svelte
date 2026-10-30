<script lang="ts">
	import { onDestroy, onMount, tick, untrack } from 'svelte';
	import { track } from '#lib/analytics/index.ts';
	import { typingText } from '#lib/library/books.ts';
	import { loadAccentsOptional, loadLayout, saveAccentsOptional } from '#lib/preferences.ts';
	import { saveTypingTest } from '#lib/storage/sessions.ts';
	import TypingSurface from '#lib/typing/TypingSurface.svelte';
	import { TypingTest } from '#lib/typing/test.svelte.ts';
	import { accentsTyped, HOW_TO_TYPE } from './accents.ts';
	import { glossFor, LANGUAGES, type LanguageId, type LanguagePassage } from './passages.ts';

	const id = $props.id();

	let languageId = $state<LanguageId>('es');
	let accentsOptional = $state(false);
	let passage = $state.raw<LanguagePassage | null>(null);
	let test = $state.raw<TypingTest | null>(null);
	let summary = $state<HTMLElement>();

	const language = $derived(LANGUAGES[languageId]);

	onMount(() => (accentsOptional = loadAccentsOptional()));
	onDestroy(() => test?.destroy());

	function open(next: LanguagePassage) {
		test?.destroy();
		passage = next;
		const { text } = typingText({ paragraphs: [next.text], words: 0 });
		test = new TypingTest({
			durationMs: null,
			makeText: () => text,
			accentInsensitive: accentsOptional
		});
	}

	function close() {
		test?.destroy();
		test = null;
		passage = null;
	}

	/** The word the caret is in, with its translation. */
	const current = $derived.by(() => {
		if (!test || !passage || test.phase === 'finished') return null;
		const { chars, cursor } = test;
		let start = Math.min(cursor, chars.length - 1);
		while (start > 0 && chars[start - 1] !== ' ') start--;
		let end = start;
		while (end < chars.length && chars[end] !== ' ') end++;
		const word = chars
			.slice(start, end)
			.join('')
			.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
		const gloss = glossFor(word, passage.glossary);
		return word && gloss ? { word, gloss } : null;
	});

	const accents = $derived(test?.phase === 'finished' ? accentsTyped(test.log) : null);
	const nextPassage = $derived(
		passage &&
			language.passages[(language.passages.indexOf(passage) + 1) % language.passages.length]
	);

	$effect(() => {
		if (test?.phase !== 'finished' || !test.stats || !passage) return;
		const finished = test;
		const typed = passage;
		untrack(() => {
			saveTypingTest(finished, {
				mode: 'language',
				layout: loadLayout(),
				source: { kind: 'language', language: languageId, passage: typed.id }
			});
			const counts = accentsTyped(finished.log);
			track('language_completed', {
				language: languageId,
				passage: typed.id,
				accents_optional: accentsOptional,
				accents_exact: counts.exact,
				accents_total: counts.total
			});
			tick().then(() => summary?.focus({ preventScroll: true }));
		});
	});
</script>

{#if !passage || !test}
	<section class="flex flex-col gap-10 pt-6">
		<header class="flex max-w-2xl flex-col gap-3">
			<p class="text-xs font-semibold tracking-widest text-accent uppercase">Languages</p>
			<h1 class="text-3xl leading-snug font-semibold text-balance">
				Practise typing in a language you’re learning
			</h1>
			<p class="leading-relaxed text-subtle">
				Short passages for beginners. Hover over a word, or just type it, to see what it means.
			</p>
			<div class="mt-1 flex rounded-md bg-surface p-0.5 text-sm" role="group" aria-label="Language">
				{#each Object.values(LANGUAGES) as option (option.id)}
					<button
						class="rounded px-3 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-accent"
						class:bg-paper={languageId === option.id}
						class:font-medium={languageId === option.id}
						class:text-subtle={languageId !== option.id}
						aria-pressed={languageId === option.id}
						lang={option.id}
						onclick={() => (languageId = option.id)}>{option.endonym}</button
					>
				{/each}
			</div>
		</header>

		<section class="flex max-w-2xl flex-col gap-3 rounded-xl bg-surface p-5">
			<h2 class="font-semibold">Typing accents</h2>
			<p class="text-sm leading-relaxed text-subtle">
				On a Mac these work with any English keyboard. On Windows, add the “US International”
				keyboard in Settings → Time &amp; language → Language. French AZERTY keyboards have é, è, à
				and ç on their own keys.
			</p>
			<div class="overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead class="text-xs text-subtle">
						<tr>
							<th class="py-1 pr-4 font-medium">Letter</th>
							<th class="py-1 pr-4 font-medium">Mac</th>
							<th class="py-1 font-medium">Windows (US International)</th>
						</tr>
					</thead>
					<tbody>
						{#each language.accents as char (char)}
							<tr class="border-t border-(--hairline)">
								<td class="py-1.5 pr-4 font-mono text-base" lang={languageId}>{char}</td>
								<td class="py-1.5 pr-4"
									><kbd class="font-mono text-xs">{HOW_TO_TYPE[char].mac}</kbd></td
								>
								<td class="py-1.5"
									><kbd class="font-mono text-xs">{HOW_TO_TYPE[char].windows}</kbd></td
								>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<label class="flex items-center gap-2 text-sm">
				<input
					type="checkbox"
					bind:checked={accentsOptional}
					onchange={() => saveAccentsOptional(accentsOptional)}
					class="size-4 accent-(--color-accent)"
				/>
				Accents optional: count e as é while you learn
			</label>
		</section>

		<section class="flex flex-col gap-3">
			<h2 class="text-lg font-semibold">Passages</h2>
			<ul class="flex flex-col">
				{#each language.passages as item (item.id)}
					<li class="border-t border-(--hairline)">
						<button
							class="grid w-full grid-cols-[1fr_auto] items-center gap-3 py-3 text-left hover:bg-surface/60 focus-visible:outline-2 focus-visible:outline-accent"
							onclick={() => open(item)}
						>
							<span class="font-serif text-lg" lang={languageId}>{item.title}</span>
							<span class="text-xs text-subtle">{item.level}</span>
						</button>
					</li>
				{/each}
			</ul>
		</section>
	</section>
{:else}
	<section class="mx-auto flex w-full max-w-[42rem] flex-col gap-6 pt-6">
		<header class="flex flex-col gap-1">
			<button
				class="self-start text-sm text-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
				onclick={close}>← {language.name} passages</button
			>
			<h1 class="font-serif text-2xl font-semibold" lang={languageId}>{passage.title}</h1>
			<p class="text-sm text-muted">
				{passage.level}{accentsOptional ? ' · accents optional' : ''}
			</p>
		</header>

		<div lang={languageId}>
			<TypingSurface
				{test}
				variant="page"
				label="Type the passage {passage.title}"
				wordTitle={(word) => glossFor(word, passage!.glossary)}
			/>
		</div>

		{#if test.phase === 'finished' && test.stats && accents}
			<div
				bind:this={summary}
				tabindex="-1"
				class="flex flex-col gap-4 rounded-xl bg-surface p-6 outline-none"
				aria-live="polite"
			>
				<h2 class="text-2xl font-semibold">
					{Math.round(test.stats.wpm)} wpm at {Math.round(test.stats.accuracy * 100)}% accuracy
				</h2>
				{#if accents.total}
					<p class="text-sm text-subtle">
						You typed {accents.exact} of {accents.total} accented letters with their accent.
						{accents.exact < accents.total
							? 'The table on the passage list shows how.'
							: 'Perfect.'}
					</p>
				{/if}
				<div class="flex flex-wrap gap-3">
					{#if nextPassage}
						<button
							class="rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
							onclick={() => open(nextPassage)}>Next: {nextPassage.title}</button
						>
					{/if}
					<button
						class="rounded-md bg-paper px-4 py-2 text-sm font-medium hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
						onclick={close}>All passages</button
					>
				</div>
			</div>
		{:else}
			<p class="min-h-6 text-center text-sm" aria-live="off">
				{#if current}
					<span class="font-medium" lang={languageId}>{current.word}</span>
					<span class="text-subtle">· {current.gloss}</span>
				{/if}
			</p>
		{/if}

		<details class="text-sm">
			<summary class="cursor-pointer text-subtle hover:text-ink">Show the glossary</summary>
			<dl id="{id}-glossary" class="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
				{#each Object.entries(passage.glossary) as [word, gloss] (word)}
					<dt class="font-medium" lang={languageId}>{word}</dt>
					<dd class="text-subtle">{gloss}</dd>
				{/each}
			</dl>
		</details>
	</section>
{/if}
