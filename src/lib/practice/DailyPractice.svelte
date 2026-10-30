<script lang="ts">
	import { onDestroy, onMount, tick, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { track } from '#lib/analytics/index.ts';
	import {
		paceWpm,
		RHYTHM_PACE,
		type Review,
		type RichText as Rich,
		type SessionStats
	} from '#lib/engine/index.ts';
	import { typingText } from '#lib/library/books.ts';
	import { lastReadBook, markCompleted } from '#lib/library/progress.ts';
	import { loadLayout } from '#lib/preferences.ts';
	import type { PracticeStep } from '#lib/storage/db.ts';
	import { loadReviews, saveReviews } from '#lib/storage/reviews.ts';
	import { loadSessions, saveTypingTest } from '#lib/storage/sessions.ts';
	import Metronome from '#lib/rhythm/Metronome.svelte';
	import TypingSurface from '#lib/typing/TypingSurface.svelte';
	import { TypingTest } from '#lib/typing/test.svelte.ts';
	import RichText from '#lib/xray/RichText.svelte';
	import {
		CHECK_DURATION_MS,
		checkText,
		drillText,
		planPractice,
		practiceInsight,
		practisedToday,
		reviewDrill,
		warmupText,
		weakPairWeights,
		type PracticeInsight,
		type PracticePlan,
		type TargetResult
	} from './plan.ts';
	import OtherModes from './OtherModes.svelte';
	import { loadAdaptivePassage, loadNextPassage, type Passage } from './passage.ts';

	type StepId = PracticeStep | 'passage';
	interface Step {
		id: StepId;
		title: string;
		description: Rich;
	}

	let phase = $state<'loading' | 'empty' | 'intro' | 'step' | 'done'>('loading');
	let passage = $state.raw<Passage | null>(null);
	let plan = $state.raw<PracticePlan | null>(null);
	let doneToday = $state(false);
	let current = $state(0);
	let test = $state.raw<TypingTest | null>(null);
	let results = $state.raw<TargetResult[]>([]);
	let checkStats = $state.raw<SessionStats | null>(null);
	let insight = $state.raw<PracticeInsight | null>(null);

	let reviews: Review[] = [];
	let firstPractice = true;

	let startButton = $state<HTMLButtonElement>();
	let stepSummary = $state<HTMLElement>();
	let summary = $state<HTMLElement>();

	const codes = (bigrams: readonly string[]): Rich =>
		bigrams.flatMap((code, i) => (i ? [', ', { code }] : [{ code }]));

	/** Paced drills run just above the typist's usual pace, like a rhythm push block. */
	const drillPaceMs = $derived(plan ? plan.profile.baselineMs * RHYTHM_PACE.push : 0);

	/** What the drill asks for, by protocol. */
	const DRILL_APPROACH = {
		targeted: [],
		accuracy: ['Accuracy first: each mistake has to be fixed before you move on. '],
		paced: ['Paced: keep to the beat, just above your usual speed. ']
	} as const;

	const steps = $derived.by((): Step[] => {
		if (!plan) return [];
		return [
			{ id: 'warmup', title: 'Warm-up', description: ['Twenty easy words to settle in'] },
			{
				id: 'drill',
				title: 'Drill',
				description: [
					...DRILL_APPROACH[plan.protocol],
					'Real words built around ',
					...codes(plan.targets)
				]
			},
			...(passage
				? [
						{
							id: 'passage' as const,
							title: 'Passage',
							description: [
								...(passage.pickedFor
									? ['Picked for your ', ...codes(passage.pickedFor), ': ']
									: []),
								`${passage.bookTitle}, ${passage.storyTitle}, part ${passage.ref.part}`
							]
						}
					]
				: []),
			{ id: 'check', title: 'Check', description: ['Thirty seconds to see where you are'] }
		];
	});
	const step = $derived(steps[current]);

	onMount(async () => {
		const [sessions, stored] = await Promise.all([loadSessions(), loadReviews()]);
		const now = Date.now();
		reviews = stored;
		plan = planPractice(sessions, stored, now);
		// The passage carries on with the book being read. With none in progress, practice
		// picks the part of the library richest in the typist's weak pairs.
		const reading = lastReadBook(sessions);
		passage =
			(reading ? await loadNextPassage(reading) : null) ??
			(plan ? await loadAdaptivePassage(weakPairWeights(plan.profile, plan.targets)) : null);
		doneToday = practisedToday(sessions, now);
		firstPractice = !sessions.some((s) => s.source.kind === 'practice');
		phase = plan ? 'intro' : 'empty';
		await tick();
		startButton?.focus();
	});

	onDestroy(() => test?.destroy());

	function makeTest(id: StepId): TypingTest {
		switch (id) {
			case 'warmup':
				return new TypingTest({ durationMs: null, makeText: () => warmupText(Math.random) });
			case 'drill':
				return new TypingTest({
					durationMs: null,
					makeText: () => drillText(plan!.targets, Math.random),
					stopOnError: plan!.protocol === 'accuracy'
				});
			case 'passage': {
				const { text } = typingText(passage!.part);
				return new TypingTest({ durationMs: null, makeText: () => text });
			}
			case 'check':
				return new TypingTest({
					durationMs: CHECK_DURATION_MS,
					makeText: () => checkText(Math.random)
				});
		}
	}

	function begin(index: number) {
		test?.destroy();
		current = index;
		test = makeTest(steps[index].id);
		phase = 'step';
		if (index === 0 && plan) {
			track('practice_started', {
				targets: plan.targets.length,
				polishing: plan.polishing,
				has_passage: passage !== null,
				protocol: plan.protocol
			});
		}
	}

	$effect(() => {
		if (test?.phase !== 'finished' || !test.stats) return;
		const finished = test;
		untrack(() => record(finished, step.id));
	});

	/** Saves a finished step and moves the schedule along after the drill. */
	function record(finished: TypingTest, id: StepId) {
		const stats = finished.stats!;
		const layout = loadLayout();
		track('practice_step_completed', {
			step: id,
			wpm: Math.round(stats.wpm),
			accuracy: Math.round(stats.accuracy * 1000) / 1000
		});

		if (id === 'passage' && passage) {
			// A passage picked from outside the reading order leaves the bookmark alone.
			if (!passage.pickedFor) markCompleted(passage.book, passage.ref);
			saveTypingTest(finished, {
				mode: 'reading',
				layout,
				source: {
					kind: 'book',
					book: passage.book,
					...passage.ref,
					...(passage.pickedFor ? { adaptive: true } : {})
				}
			});
		} else if (id !== 'passage') {
			saveTypingTest(finished, {
				mode: id === 'check' ? 'test' : id,
				layout,
				source: {
					kind: 'practice',
					step: id,
					...(id === 'drill' ? { targets: plan!.targets, protocol: plan!.protocol } : {})
				}
			});
		}

		if (id === 'drill' && plan) {
			results = reviewDrill(plan, finished.log, reviews, Date.now());
			saveReviews(results.flatMap((r) => (r.review ? [r.review] : [])));
		}

		if (id === 'check') {
			checkStats = stats;
			insight = practiceInsight(results, Date.now());
			track('practice_completed', { improved: insight.improved, first: firstPractice });
			phase = 'done';
			tick().then(() => summary?.focus({ preventScroll: true }));
		} else {
			tick().then(() => {
				stepSummary?.focus({ preventScroll: true });
				stepSummary?.scrollIntoView({ block: 'center', behavior: 'smooth' });
			});
		}
	}

	function next() {
		if (current < steps.length - 1) begin(current + 1);
	}

	// Enter moves on from a finished step, unless a control has focus.
	function onwindowkeydown(e: KeyboardEvent) {
		const onControl = document.activeElement?.closest(
			'button, a[href], input, select, textarea, summary'
		);
		if (phase === 'step' && test?.phase === 'finished' && e.key === 'Enter' && !onControl) {
			e.preventDefault();
			next();
		}
	}

	const formatMs = (ms: number) => `${Math.round(ms)} ms`;
</script>

<svelte:window onkeydown={onwindowkeydown} />

{#if phase === 'empty'}
	<section class="flex max-w-xl flex-col items-start gap-4 pt-10">
		<p class="text-xs font-semibold tracking-widest text-accent uppercase">Today’s practice</p>
		<h1 class="text-3xl font-semibold text-balance">Take the X-Ray first</h1>
		<p class="leading-relaxed text-subtle">
			Practice is built from your own typing. The 60-second test shows which letter pairs slow you
			down, and the drill starts from there.
		</p>
		<a
			href={resolve('/')}
			class="mt-2 rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			>Take the typing test</a
		>
	</section>
	<div class="mt-12 max-w-2xl"><OtherModes /></div>
{:else if phase === 'intro' && plan}
	<section class="flex max-w-2xl flex-col gap-8 pt-6">
		<header class="flex flex-col gap-3">
			<p class="text-xs font-semibold tracking-widest text-accent uppercase">Today’s practice</p>
			<h1 class="text-3xl leading-snug font-semibold text-balance">
				{#if plan.polishing}
					Nothing stands out, so today polishes your slowest pairs
				{:else}
					Today you’ll work on <RichText parts={codes(plan.targets)} />
				{/if}
			</h1>
			<p class="leading-relaxed text-subtle">
				About seven minutes, in {steps.length} short steps. Aim for steady and accurate; speed follows.
			</p>
			{#if plan.switchedFor}
				{@const wpm = Math.round(plan.switchedFor.recentWpm)}
				<p class="rounded-md bg-surface p-3 text-sm leading-relaxed">
					Your speed has held at about {wpm} wpm for two weeks, so the drill is trying a new approach.
					<RichText parts={DRILL_APPROACH[plan.protocol]} />
				</p>
			{/if}
			{#if doneToday}
				<p class="text-sm text-muted">
					You’ve already practised today. Another round is fine, and so is a rest.
				</p>
			{/if}
		</header>

		<ol class="flex flex-col">
			{#each steps as item, i (item.id)}
				<li class="grid grid-cols-[2rem_1fr] gap-x-3 border-t border-(--hairline) py-3">
					<span class="font-mono text-sm text-muted">{i + 1}</span>
					<div>
						<p class="font-medium">{item.title}</p>
						<p class="text-sm text-subtle"><RichText parts={item.description} /></p>
					</div>
				</li>
			{/each}
		</ol>

		<div class="flex flex-wrap items-center gap-3">
			<button
				bind:this={startButton}
				class="rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
				onclick={() => begin(0)}
			>
				Start
			</button>
			<span class="text-xs text-muted">or press <kbd class="font-mono">enter</kbd></span>
		</div>

		<OtherModes />
	</section>
{:else if phase === 'step' && test && step}
	<!-- A passage is set as a page of prose; word steps use the full width, like the test. -->
	<section class="flex flex-col gap-6 pt-6" class:prose-column={step.id === 'passage'}>
		<header class="flex flex-col gap-1">
			<p class="text-xs font-semibold tracking-widest text-accent uppercase">
				Step {current + 1} of {steps.length} · {step.title}
			</p>
			<p class="flex items-center gap-2 text-sm text-subtle">
				{#if step.id === 'drill' && plan?.protocol === 'paced'}
					<Metronome intervalMs={drillPaceMs} push />
					<span class="sr-only">Pace: {Math.round(paceWpm(drillPaceMs))} words per minute.</span>
				{/if}
				<span><RichText parts={step.description} /></span>
			</p>
		</header>

		{#if step.id === 'check'}
			<p
				class="font-mono text-2xl tabular-nums transition-colors"
				class:text-accent={test.phase === 'running'}
				class:text-muted={test.phase === 'ready'}
				aria-live="off"
			>
				{Math.ceil(test.remainingMs / 1000)}
			</p>
		{/if}

		{#key test}
			<TypingSurface
				{test}
				variant={step.id === 'passage' ? 'page' : 'lines'}
				paragraphStarts={step.id === 'passage' && passage
					? typingText(passage.part).paragraphStarts
					: [0]}
				label="{step.title}: type the text shown"
			/>
		{/key}

		{#if test.phase === 'finished' && test.stats && step.id !== 'check'}
			<div
				bind:this={stepSummary}
				tabindex="-1"
				class="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl bg-surface p-5 outline-none"
				aria-live="polite"
			>
				<p class="font-medium">{step.title} done</p>
				<p class="text-sm text-subtle">
					{Math.round(test.stats.wpm)} wpm · {Math.round(test.stats.accuracy * 100)}% accuracy
				</p>
				<div class="ml-auto flex items-center gap-3">
					<button
						class="rounded-md bg-ink px-4 py-1.5 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
						onclick={next}>Next: {steps[current + 1].title}</button
					>
					<span class="text-xs text-muted">or press <kbd class="font-mono">enter</kbd></span>
				</div>
			</div>
		{:else if test.phase !== 'finished'}
			<p class="text-center text-xs text-muted">
				{test.phase === 'ready' ? 'Start typing when you’re ready.' : 'Steady beats fast.'}
			</p>
		{/if}
	</section>
{:else if phase === 'done' && insight && checkStats}
	<section
		bind:this={summary}
		tabindex="-1"
		class="flex max-w-2xl flex-col gap-8 pt-6 outline-none"
		aria-live="polite"
	>
		<header class="flex flex-col gap-3">
			<p class="text-xs font-semibold tracking-widest text-accent uppercase">Practice complete</p>
			<h1 class="text-3xl leading-snug font-semibold text-balance">
				<RichText parts={insight.title} />
			</h1>
			<p class="leading-relaxed text-subtle"><RichText parts={insight.detail} /></p>
		</header>

		<dl class="flex flex-wrap gap-x-10 gap-y-3">
			<div>
				<dt class="text-xs text-subtle">Check: words per minute</dt>
				<dd class="text-3xl font-semibold">{Math.round(checkStats.wpm)}</dd>
			</div>
			<div>
				<dt class="text-xs text-subtle">Accuracy</dt>
				<dd class="text-3xl font-semibold">{Math.round(checkStats.accuracy * 100)}%</dd>
			</div>
		</dl>

		{#if results.some((r) => r.before?.samples && r.after?.samples)}
			<section class="flex flex-col gap-2">
				<h2 class="text-sm font-semibold">Today’s drill</h2>
				<ul class="flex flex-col">
					{#each results as result (result.bigram)}
						{#if result.before?.samples && result.after?.samples}
							<li
								class="flex items-center justify-between gap-4 border-t border-(--hairline) py-2 text-sm"
							>
								<RichText parts={[{ code: result.bigram }]} />
								<span class="text-subtle tabular-nums"
									>{formatMs(result.before.meanMs)} → {formatMs(result.after.meanMs)}</span
								>
							</li>
						{/if}
					{/each}
				</ul>
			</section>
		{/if}

		<div class="flex flex-wrap items-center gap-4">
			<a
				href={resolve('/')}
				class="rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
				>Take a full X-Ray</a
			>
			<a href={resolve('/read')} class="text-sm text-subtle hover:text-ink">Keep reading</a>
		</div>

		<OtherModes />
	</section>
{/if}

<style>
	.prose-column {
		width: 100%;
		max-width: 42rem;
		margin-inline: auto;
	}
</style>
