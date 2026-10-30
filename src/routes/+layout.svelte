<script lang="ts">
	import './layout.css';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import favicon from '#lib/assets/favicon.svg';
	import { BRAND_NAME } from '#lib/brand.ts';
	import Logo from '#lib/Logo.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const links = [
		{ href: resolve('/'), label: 'Typing test', active: (path: string) => path === resolve('/') },
		{
			href: resolve('/practice'),
			label: 'Practice',
			active: (path: string) => path.startsWith(resolve('/practice'))
		},
		{
			href: resolve('/progress'),
			label: 'Progress',
			active: (path: string) => path.startsWith(resolve('/progress'))
		},
		{
			href: resolve('/read'),
			label: 'Library',
			active: (path: string) => path.startsWith(resolve('/read'))
		}
	];
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta property="og:site_name" content={BRAND_NAME} />
	<meta property="og:type" content="website" />
	<meta property="og:image" content={new URL('/og.png', page.url.origin).href} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta
		property="og:image:alt"
		content="{BRAND_NAME}: a 60-second typing test that X-rays your keyboard"
	/>
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<div class="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 sm:px-8">
	<header class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-6">
		<a
			href={resolve('/')}
			class="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
		>
			<Logo />
		</a>
		<nav aria-label="Main">
			<ul class="flex flex-wrap gap-1 text-sm">
				{#each links as link (link.href)}
					{@const current = link.active(page.url.pathname)}
					<li>
						<a
							href={link.href}
							class="rounded-md px-3 py-1.5 whitespace-nowrap transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
							class:bg-surface={current}
							class:text-ink={current}
							class:text-subtle={!current}
							aria-current={current ? 'page' : undefined}>{link.label}</a
						>
					</li>
				{/each}
			</ul>
		</nav>
	</header>

	{@render children()}
</div>
