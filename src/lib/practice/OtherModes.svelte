<script lang="ts">
	import { resolve } from '$app/paths';

	const modes = [
		{
			href: resolve('/rhythm'),
			title: 'Rhythm',
			description: 'Type to a metronome set from your own pace, easing off and pushing in turns.'
		},
		{
			href: resolve('/race'),
			title: 'Race your best',
			description: 'Retype your fastest test against a replay of yourself.'
		}
	];
</script>

<section class="flex flex-col gap-3">
	<h2 class="text-sm font-semibold">Other ways to practise</h2>
	<ul class="grid gap-px overflow-hidden rounded-lg bg-(--hairline) sm:grid-cols-2">
		{#each modes as mode (mode.href)}
			<li class="flex bg-paper">
				<a
					href={mode.href}
					class="flex w-full flex-col gap-1 p-4 hover:bg-surface/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
				>
					<span class="font-medium">{mode.title}</span>
					<span class="text-sm text-subtle">{mode.description}</span>
				</a>
			</li>
		{/each}
	</ul>
</section>
