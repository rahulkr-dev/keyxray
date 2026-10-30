<script lang="ts">
	import { BRAND_NAME } from '#lib/brand.ts';
	import { partKey } from '#lib/library/books.ts';
	import PartReader from '#lib/library/PartReader.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.story.title}, part {data.ref.part} · {BRAND_NAME}</title>
</svelte:head>

<main class="flex flex-col gap-6 pb-24">
	<!-- A fresh reader per part, so moving on starts a new typing session. -->
	{#key `${data.book.slug}/${partKey(data.ref)}`}
		<PartReader
			title={data.book.title}
			progressKey={data.book.slug}
			source={{ kind: 'book', book: data.book.slug, ...data.ref }}
			story={data.story}
			part={data.part}
			ref={data.ref}
			bookPart={data.bookPart}
			next={data.next}
			nextStoryTitle={data.nextStoryTitle}
			nextPreview={data.nextPreview}
		/>
	{/key}
</main>
