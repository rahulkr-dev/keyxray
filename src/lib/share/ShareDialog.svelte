<script lang="ts">
	import type { Layout, SessionStats, XRay } from '#lib/engine/index.ts';
	import { track } from '#lib/analytics/index.ts';
	import { BRAND_NAME } from '#lib/brand.ts';
	import { copyImage, downloadBlob, shareFile, shareSupport } from './actions.ts';
	import { IMAGE_HEIGHT, IMAGE_WIDTH, renderShareImage } from './image.ts';
	import { plainText } from './text-layout.ts';

	let { xray, stats, layout }: { xray: XRay; stats: SessionStats; layout: Layout } = $props();

	const FILENAME = 'keyboard-x-ray.png';

	let dialog: HTMLDialogElement;
	let file = $state<File | null>(null);
	let previewUrl = $state<string | null>(null);
	let support = $state({ copy: false, share: false });
	let status = $state('');
	let failed = $state(false);

	const headline = $derived(plainText(xray.insight.title));

	async function open() {
		status = '';
		failed = false;
		dialog.showModal();
		track('xray_share_opened', { insight: xray.insight.kind });
		try {
			const blob = await renderShareImage({
				xray,
				stats,
				layout,
				brand: BRAND_NAME,
				site: location.host
			});
			file = new File([blob], FILENAME, { type: 'image/png' });
			previewUrl = URL.createObjectURL(blob);
			support = shareSupport(file);
		} catch {
			failed = true;
		}
	}

	function onclose() {
		if (previewUrl) URL.revokeObjectURL(previewUrl);
		previewUrl = null;
		file = null;
	}

	function download() {
		if (!file) return;
		downloadBlob(file, FILENAME);
		status = 'Image saved.';
		track('xray_shared', { method: 'download' });
	}

	async function copy() {
		if (!file) return;
		try {
			await copyImage(file);
			status = 'Image copied. Paste it into your post.';
			track('xray_shared', { method: 'copy' });
		} catch {
			status = 'Your browser blocked copying. Use Save image instead.';
		}
	}

	async function share() {
		if (!file) return;
		const text = `My Keyboard X-Ray: ${headline}. Take the 60-second test at ${location.origin}`;
		try {
			if (await shareFile(file, text)) {
				status = 'Shared.';
				track('xray_shared', { method: 'share' });
			}
		} catch {
			status = 'Sharing didn’t work here. Use Save image instead.';
		}
	}
</script>

<button
	class="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
	onclick={open}
>
	<svg aria-hidden="true" viewBox="0 0 20 20" class="size-4" fill="none" stroke="currentColor">
		<path
			d="M10 3v10M6 7l4-4 4 4M4 12v3a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-3"
			stroke-width="1.8"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	</svg>
	Share my X-Ray
</button>

<dialog
	bind:this={dialog}
	{onclose}
	class="m-auto w-[min(44rem,calc(100vw-2rem))] rounded-xl bg-paper p-0 text-ink shadow-2xl backdrop:bg-black/50"
	aria-labelledby="share-title"
>
	<div class="flex flex-col gap-5 p-5 sm:p-6">
		<div class="flex items-start justify-between gap-4">
			<div>
				<h2 id="share-title" class="text-lg font-semibold">Share your X-Ray</h2>
				<p class="text-sm text-subtle">Post it wherever you talk about typing or keyboards.</p>
			</div>
			<button
				class="rounded-md px-2 py-1 text-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
				aria-label="Close"
				onclick={() => dialog.close()}>✕</button
			>
		</div>

		<div
			class="overflow-hidden rounded-lg bg-surface shadow-[0_0_0_1px_var(--hairline)]"
			style:aspect-ratio="{IMAGE_WIDTH} / {IMAGE_HEIGHT}"
		>
			{#if previewUrl}
				<img
					src={previewUrl}
					alt="Keyboard X-Ray card: {headline}. {Math.round(
						stats.wpm
					)} words per minute, {Math.round(stats.accuracy * 100)}% accuracy."
					class="size-full"
				/>
			{:else}
				<p class="flex size-full items-center justify-center text-sm text-subtle">
					{failed
						? 'Sorry, the image couldn’t be created in this browser.'
						: 'Creating your image…'}
				</p>
			{/if}
		</div>

		<div class="flex flex-wrap items-center gap-2">
			{#if support.share}
				<button class="action primary" disabled={!file} onclick={share}>Share…</button>
			{/if}
			{#if support.copy}
				<button class="action" class:primary={!support.share} disabled={!file} onclick={copy}
					>Copy image</button
				>
			{/if}
			<button class="action" disabled={!file} onclick={download}>Save image</button>
			<p class="text-sm text-subtle" role="status">{status}</p>
		</div>
	</div>
</dialog>

<style>
	.action {
		border-radius: 0.375rem;
		padding: 0.5rem 1rem;
		font-size: 0.875rem;
		font-weight: 500;
		background: var(--color-surface);
		transition: opacity 120ms;
	}

	.action.primary {
		background: var(--color-ink);
		color: var(--color-paper);
	}

	.action:hover:not(:disabled) {
		opacity: 0.85;
	}

	.action:disabled {
		opacity: 0.5;
	}

	.action:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: 2px;
	}
</style>
