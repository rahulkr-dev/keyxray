<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { track, type AnalyticsEvents } from '#lib/analytics/index.ts';

	type Status = 'idle' | 'sending' | 'joined' | 'already' | 'invalid' | 'unavailable' | 'error';
	interface Result {
		status: Status;
		message?: string;
	}

	let {
		source,
		/** The server's answer when the form was submitted without JavaScript. */
		initial = null
	}: { source: string; initial?: Result | null } = $props();

	const id = $props.id();
	// svelte-ignore state_referenced_locally
	let status = $state<Status>(initial?.status ?? 'idle');
	// svelte-ignore state_referenced_locally
	let message = $state(initial?.message ?? '');

	const FALLBACK_ERROR = 'Something went wrong. Please try again.';

	function record(outcome: AnalyticsEvents['email_submitted']['outcome']) {
		track('email_submitted', { source, outcome });
	}
</script>

{#if status === 'joined' || status === 'already'}
	<p class="rounded-md bg-paper px-4 py-3 text-sm" role="status">
		{status === 'joined'
			? 'You’re on the list. We’ll email you when the daily plan is ready.'
			: 'You’re already on the list. We’ll be in touch when it’s ready.'}
	</p>
{:else}
	<form
		method="POST"
		action={resolve('/waitlist')}
		class="flex flex-col gap-2"
		use:enhance={() => {
			status = 'sending';
			message = '';
			return async ({ result }) => {
				if (result.type === 'success' || result.type === 'failure') {
					const data = (result.data ?? {}) as Partial<Result>;
					status = data.status ?? (result.type === 'success' ? 'joined' : 'error');
					message = data.message ?? (result.type === 'failure' ? FALLBACK_ERROR : '');
				} else {
					status = 'error';
					message = FALLBACK_ERROR;
				}
				if (status === 'joined' || status === 'already' || status === 'unavailable') record(status);
				else if (status === 'error') record('error');
			};
		}}
	>
		<input type="hidden" name="source" value={source} />
		<div class="absolute -left-[9999px]" aria-hidden="true">
			<label>Leave this empty <input name="website" tabindex="-1" autocomplete="off" /></label>
		</div>

		<label for="{id}-email" class="sr-only">Email address</label>
		<div class="flex flex-wrap gap-2">
			<input
				id="{id}-email"
				type="email"
				name="email"
				required
				autocomplete="email"
				placeholder="you@example.com"
				aria-invalid={status === 'invalid' || undefined}
				aria-describedby={message ? `${id}-message` : undefined}
				class="min-w-0 flex-1 basis-56 rounded-md border border-(--hairline) bg-paper px-3 py-2 text-sm placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
			/>
			<button
				class="rounded-md bg-ink px-4 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60"
				disabled={status === 'sending'}
			>
				{status === 'sending' ? 'Joining…' : 'Notify me'}
			</button>
		</div>
		{#if message}
			<p id="{id}-message" class="text-sm text-error" role="alert">{message}</p>
		{/if}
		<p class="text-xs text-muted">We’ll only use your email to tell you when it launches.</p>
	</form>
{/if}
