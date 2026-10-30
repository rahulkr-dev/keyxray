<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { track } from '#lib/analytics/index.ts';
	import type { UserText } from '#lib/storage/db.ts';
	import { saveText } from '#lib/storage/texts.ts';
	import { chaptersFromPlainText, prepareChapters, type RawChapter } from './prepare.ts';
	import { titleFromText } from './texts.ts';

	const id = $props.id();

	let title = $state('');
	let pasted = $state('');
	let error = $state('');
	let busy = $state(false);

	/** Prepares, saves and opens a text. */
	async function add(chapters: RawChapter[], name: string, origin: UserText['origin']) {
		const stories = prepareChapters(chapters);
		if (!stories.length) {
			error = 'There isn’t enough text there to practise on. Try a few paragraphs or more.';
			return;
		}
		const saved = await saveText({ title: name, origin, stories });
		if (!saved) {
			error = 'This browser couldn’t save the text. Check that site data isn’t blocked.';
			return;
		}
		track('text_imported', {
			origin: origin.kind,
			chapters: stories.length,
			parts: stories.reduce((sum, s) => sum + s.parts.length, 0)
		});
		await goto(resolve('/texts/[id]', { id: saved.id }));
	}

	async function addPasted(event: SubmitEvent) {
		event.preventDefault();
		error = '';
		busy = true;
		const name = title.trim() || titleFromText(pasted);
		await add(chaptersFromPlainText(pasted, name), name, { kind: 'paste' });
		busy = false;
	}
</script>

<form class="flex flex-col gap-3" onsubmit={addPasted}>
	<label class="flex flex-col gap-1 text-sm">
		<span class="font-medium">Title <span class="font-normal text-subtle">(optional)</span></span>
		<input
			bind:value={title}
			class="rounded-md border border-(--hairline) bg-paper px-3 py-2 focus-visible:outline-2 focus-visible:outline-accent"
			maxlength="120"
		/>
	</label>
	<label class="flex flex-col gap-1 text-sm">
		<span class="font-medium">Text</span>
		<textarea
			bind:value={pasted}
			required
			rows="8"
			class="rounded-md border border-(--hairline) bg-paper px-3 py-2 font-serif leading-relaxed focus-visible:outline-2 focus-visible:outline-accent"
			aria-describedby="{id}-hint"
			placeholder="Paste an article, notes, a chapter: anything you’d like to type."></textarea>
		<span id="{id}-hint" class="text-xs text-muted">
			Leave a blank line between paragraphs. Long texts are split into five-minute parts.
		</span>
	</label>
	{#if error}
		<p role="alert" class="text-sm text-error">{error}</p>
	{/if}
	<div>
		<button
			type="submit"
			disabled={busy}
			class="rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60"
		>
			Add text
		</button>
	</div>
</form>
