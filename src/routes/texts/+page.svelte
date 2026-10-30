<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { BRAND_NAME } from '#lib/brand.ts';
	import { loadProgress } from '#lib/library/progress.ts';
	import PageMeta from '#lib/PageMeta.svelte';
	import type { UserText } from '#lib/storage/db.ts';
	import { deleteText, loadTexts } from '#lib/storage/texts.ts';
	import AddText from '#lib/texts/AddText.svelte';
	import { textProgressKey } from '#lib/texts/texts.ts';

	let texts = $state.raw<UserText[]>([]);
	let loaded = $state(false);

	onMount(async () => {
		texts = await loadTexts();
		loaded = true;
	});

	const partsIn = (text: UserText) => text.stories.reduce((sum, s) => sum + s.parts.length, 0);
	const typedIn = (text: UserText) => loadProgress(textProgressKey(text.id)).completed.length;

	async function remove(text: UserText) {
		await deleteText(text.id);
		texts = texts.filter((t) => t.id !== text.id);
	}
</script>

<PageMeta
	title="Your texts · {BRAND_NAME}"
	description="Practise touch typing on anything you like: paste text, add an e-book or import a web page, and type it in five-minute parts."
/>

<main class="flex flex-col gap-12 pt-6 pb-24">
	<header class="flex max-w-2xl flex-col gap-3">
		<a
			href={resolve('/read')}
			class="text-xs font-semibold tracking-widest text-accent uppercase hover:underline">Library</a
		>
		<h1 class="text-3xl leading-snug font-semibold text-balance">Your texts</h1>
		<p class="leading-relaxed text-subtle">
			Type what you actually want to read. Your texts are kept in this browser only. Web pages are
			fetched through our server to import them, and nothing is stored there.
		</p>
	</header>

	{#if loaded && texts.length}
		<section class="flex flex-col gap-3">
			<h2 class="text-lg font-semibold">Added</h2>
			<ul class="flex flex-col">
				{#each texts as text (text.id)}
					{@const typed = typedIn(text)}
					<li class="flex items-center gap-4 border-t border-(--hairline) py-3">
						<a
							href={resolve('/texts/[id]', { id: text.id })}
							class="flex flex-1 flex-col hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
						>
							<span class="font-serif text-lg">{text.title}</span>
							<span class="text-xs text-subtle">
								{typed ? `${typed} of ${partsIn(text)} parts typed` : `${partsIn(text)} parts`}
								{#if text.origin.kind === 'url'}· {new URL(text.origin.url).hostname}{/if}
								{#if text.origin.kind === 'file'}· {text.origin.name}{/if}
							</span>
						</a>
						<button
							class="rounded px-2 py-1 text-sm text-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
							onclick={() => remove(text)}
							aria-label="Remove {text.title}">Remove</button
						>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<section class="flex max-w-2xl flex-col gap-4">
		<h2 class="text-lg font-semibold">Add a text</h2>
		<AddText />
	</section>
</main>
