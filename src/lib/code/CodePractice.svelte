<script lang="ts">
	import { onDestroy, tick, untrack } from 'svelte';
	import { track } from '#lib/analytics/index.ts';
	import { loadLayout } from '#lib/preferences.ts';
	import { saveTypingTest } from '#lib/storage/sessions.ts';
	import TypingSurface from '#lib/typing/TypingSurface.svelte';
	import { TypingTest } from '#lib/typing/test.svelte.ts';
	import { prepareCode } from './prepare.ts';
	import { LANGUAGES, pickSnippet, type CodeLanguage, type Snippet } from './snippets.ts';
	import { slowSymbols } from './symbols.ts';

	const id = $props.id();

	let language = $state<CodeLanguage>('javascript');
	let snippet = $state.raw<Snippet>(pickSnippet('javascript', Math.random));
	/** The typist's own code, when they've pasted some. */
	let own = $state<string | null>(null);
	let draft = $state('');
	let test = $state.raw(newTest());
	let summary = $state<HTMLElement>();

	function newTest() {
		return new TypingTest({
			durationMs: null,
			autoIndent: true,
			makeText: () => own ?? snippet.code
		});
	}

	function load(next: () => void) {
		next();
		test.destroy();
		test = newTest();
	}

	const chooseLanguage = (choice: CodeLanguage) =>
		load(() => {
			language = choice;
			own = null;
			snippet = pickSnippet(choice, Math.random);
		});
	const another = () =>
		load(() => {
			own = null;
			snippet = pickSnippet(language, Math.random, snippet);
		});
	function typeOwn(event: SubmitEvent) {
		event.preventDefault();
		const code = prepareCode(draft);
		if (code) load(() => (own = code));
	}

	onDestroy(() => test.destroy());

	const symbols = $derived(
		test.phase === 'finished' ? (slowSymbols(test.log) ?? []).filter((s) => s.ratio > 1.2) : []
	);

	$effect(() => {
		if (test.phase !== 'finished' || !test.stats) return;
		const finished = test;
		const lang = own ? 'own' : language;
		untrack(() => {
			saveTypingTest(finished, {
				mode: 'code',
				layout: loadLayout(),
				source: { kind: 'code', language: lang }
			});
			track('code_completed', {
				language: lang,
				wpm: Math.round(finished.stats!.wpm),
				accuracy: Math.round(finished.stats!.accuracy * 1000) / 1000
			});
			tick().then(() => summary?.focus({ preventScroll: true }));
		});
	});

	// Enter types newlines while coding; once finished it brings the next snippet.
	function onwindowkeydown(e: KeyboardEvent) {
		const onControl = document.activeElement?.closest('button, a[href], input, select, textarea');
		if (test.phase === 'finished' && e.key === 'Enter' && !onControl) {
			e.preventDefault();
			if (own) load(() => {});
			else another();
		}
	}
</script>

<svelte:window onkeydown={onwindowkeydown} />

<section class="flex flex-col gap-6 pt-6">
	<header class="flex flex-col gap-3">
		<p class="text-xs font-semibold tracking-widest text-accent uppercase">Code</p>
		<div class="flex flex-wrap gap-1" role="group" aria-label="Language">
			{#each LANGUAGES as option (option.id)}
				<button
					class="rounded-md px-3 py-1 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-accent"
					class:bg-surface={!own && language === option.id}
					class:font-medium={!own && language === option.id}
					class:text-subtle={own || language !== option.id}
					aria-pressed={!own && language === option.id}
					onclick={() => chooseLanguage(option.id)}>{option.name}</button
				>
			{/each}
		</div>
		<p class="text-sm text-subtle">
			{own ? 'Your own code.' : `${snippet.title}.`} Press Enter at the end of each line; indentation
			is skipped for you, as an editor would.
		</p>
	</header>

	{#key test}
		<TypingSurface {test} variant="code" label="Code: type the code shown" />
	{/key}

	{#if test.phase === 'finished' && test.stats}
		<div
			bind:this={summary}
			tabindex="-1"
			class="flex flex-col gap-4 rounded-xl bg-surface p-6 outline-none"
			aria-live="polite"
		>
			<h1 class="text-2xl font-semibold">
				{Math.round(test.stats.wpm)} wpm at {Math.round(test.stats.accuracy * 100)}% accuracy
			</h1>
			{#if symbols.length}
				<div class="flex flex-col gap-2">
					<p class="text-sm text-subtle">Symbols that slowed you down most:</p>
					<ul class="flex flex-wrap gap-2">
						{#each symbols.slice(0, 4) as stat (stat.symbol)}
							<li class="flex items-center gap-2 rounded-md bg-paper px-2.5 py-1 text-sm">
								<code class="font-mono">{stat.symbol}</code>
								<span class="text-xs text-subtle">{stat.ratio.toFixed(1)}× your usual</span>
							</li>
						{/each}
					</ul>
				</div>
			{:else}
				<p class="text-sm text-subtle">No symbol held you up noticeably. Nicely done.</p>
			{/if}
			<div class="flex flex-wrap items-center gap-3">
				<button
					class="rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
					onclick={() => (own ? load(() => {}) : another())}
					>{own ? 'Type it again' : 'Next snippet'}</button
				>
				<span class="text-xs text-muted">or press <kbd class="font-mono">enter</kbd></span>
			</div>
		</div>
	{:else if test.phase === 'ready'}
		<button
			class="self-start text-sm text-subtle underline-offset-2 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-accent"
			onclick={another}>Another snippet</button
		>
	{/if}

	<details class="max-w-2xl">
		<summary class="cursor-pointer text-sm text-subtle hover:text-ink">Type your own code</summary>
		<form class="mt-3 flex flex-col gap-3" onsubmit={typeOwn}>
			<label for="{id}-code" class="sr-only">Your code</label>
			<textarea
				id="{id}-code"
				bind:value={draft}
				required
				rows="8"
				spellcheck="false"
				class="rounded-md border border-(--hairline) bg-paper px-3 py-2 font-mono text-sm focus-visible:outline-2 focus-visible:outline-accent"
				placeholder="Paste a function, a config file, a query…"></textarea>
			<div>
				<button
					type="submit"
					class="rounded-md bg-surface px-4 py-2 text-sm font-medium hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
					>Type this</button
				>
			</div>
		</form>
	</details>
</section>
