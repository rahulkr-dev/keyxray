<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { track } from '#lib/analytics/index.ts';
	import type { UserText } from '#lib/storage/db.ts';
	import { saveText } from '#lib/storage/texts.ts';
	import { extractParagraphs, pageTitle, readableRoot } from './html.ts';
	import { chaptersFromPlainText, prepareChapters, type RawChapter } from './prepare.ts';
	/** Books and plain text files up to this size are read; larger ones are refused. */
	const MAX_FILE_BYTES = 20 * 1024 * 1024;
	import { titleFromText } from './texts.ts';

	const id = $props.id();

	let title = $state('');
	let pasted = $state('');
	let address = $state('');
	let error = $state('');
	let busy = $state(false);
	// Adding works only once the page is live; before then the controls stay disabled
	// rather than silently dropping a submission or a chosen file.
	let ready = $state(false);
	onMount(() => (ready = true));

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

	async function addFile(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		error = '';
		if (file.size > MAX_FILE_BYTES) {
			error = 'That file is too large. Files up to 20 MB can be added.';
			return;
		}
		busy = true;
		try {
			if (/\.epub$/i.test(file.name)) {
				// Loaded only when needed, as most visits never add a book.
				const { readEpub } = await import('./epub.ts');
				const book = readEpub(new Uint8Array(await file.arrayBuffer()));
				const name = title.trim() || book.title;
				await add(book.chapters, name, { kind: 'file', name: file.name });
			} else {
				const name = title.trim() || file.name.replace(/\.[^.]+$/, '');
				await add(chaptersFromPlainText(await file.text(), name), name, {
					kind: 'file',
					name: file.name
				});
			}
		} catch {
			error = 'That file couldn’t be read. EPUB books without DRM and plain text files work.';
		}
		busy = false;
	}

	async function addFromUrl(event: SubmitEvent) {
		event.preventDefault();
		error = '';
		busy = true;
		try {
			const response = await fetch(resolve('/api/page'), {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ url: address })
			});
			const page = (await response.json()) as {
				message?: string;
				url: string;
				contentType: string;
				body: string;
			};
			if (!response.ok) {
				error = page.message ?? 'That page couldn’t be imported.';
			} else if (/^text\/plain/i.test(page.contentType)) {
				const name = title.trim() || titleFromText(page.body);
				await add(chaptersFromPlainText(page.body, name), name, { kind: 'url', url: page.url });
			} else {
				const doc = new DOMParser().parseFromString(page.body, 'text/html');
				const name = title.trim() || pageTitle(doc) || new URL(page.url).hostname;
				const chapter = { title: name, paragraphs: extractParagraphs(readableRoot(doc)) };
				await add([chapter], name, { kind: 'url', url: page.url });
			}
		} catch {
			error = 'That page couldn’t be imported. Check the address and your connection.';
		}
		busy = false;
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
	<div class="flex flex-wrap items-center gap-x-4 gap-y-2">
		<button
			type="submit"
			disabled={busy || !ready}
			class="rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60"
		>
			Add text
		</button>
		<span class="text-sm text-subtle">or</span>
		<label
			class="cursor-pointer rounded-md bg-surface px-4 py-2 text-sm font-medium transition-opacity focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent hover:opacity-85"
		>
			Choose a file
			<input
				type="file"
				accept=".epub,.txt,application/epub+zip,text/plain"
				class="sr-only"
				disabled={busy || !ready}
				onchange={addFile}
			/>
		</label>
		<span class="text-xs text-muted">EPUB book or .txt file</span>
	</div>
</form>

<form class="mt-8 flex flex-col gap-3 border-t border-(--hairline) pt-6" onsubmit={addFromUrl}>
	<label class="flex flex-col gap-1 text-sm">
		<span class="font-medium">Or import a web page</span>
		<input
			type="url"
			bind:value={address}
			required
			placeholder="https://"
			class="rounded-md border border-(--hairline) bg-paper px-3 py-2 focus-visible:outline-2 focus-visible:outline-accent"
		/>
	</label>
	<div>
		<button
			type="submit"
			disabled={busy || !ready}
			class="rounded-md bg-surface px-4 py-2 text-sm font-medium transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60"
		>
			Import page
		</button>
	</div>
</form>
