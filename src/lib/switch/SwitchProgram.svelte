<script lang="ts">
	import { onDestroy, onMount, tick, untrack } from 'svelte';
	import { track } from '#lib/analytics/index.ts';
	import { LAYOUTS, type LayoutId } from '#lib/engine/index.ts';
	import type { StoredSession } from '#lib/storage/db.ts';
	import { loadSessions, saveTypingTest } from '#lib/storage/sessions.ts';
	import TypingSurface from '#lib/typing/TypingSurface.svelte';
	import { TypingTest } from '#lib/typing/test.svelte.ts';
	import KeyMap from './KeyMap.svelte';
	import { lessonWords, newLettersOn, PROGRAM_DAYS, unlockedLetters } from './program.ts';
	import {
		completeToday,
		loadProgram,
		programDay,
		saveProgram,
		type SwitchProgram
	} from './state.ts';

	const TARGETS: readonly LayoutId[] = ['colemak', 'dvorak'];

	let loaded = $state(false);
	let program = $state.raw<SwitchProgram | null>(null);
	let choice = $state<LayoutId>('colemak');
	let translate = $state(true);
	let confirmingEnd = $state(false);
	let lessons = $state.raw<StoredSession[]>([]);
	let test = $state.raw<TypingTest | null>(null);
	let summary = $state<HTMLElement>();

	const today = $derived(program ? programDay(program, Date.now()) : null);
	const layout = $derived(program ? LAYOUTS[program.layout] : null);
	const unlocked = $derived(layout && today ? unlockedLetters(layout, today.day) : []);
	const fresh = $derived(layout && today ? newLettersOn(layout, today.day) : []);

	onMount(async () => {
		program = loadProgram();
		if (program) startLesson();
		lessons = (await loadSessions()).filter((s) => s.mode === 'switch');
		loaded = true;
	});

	onDestroy(() => test?.destroy());

	function startLesson() {
		test?.destroy();
		const letters = unlocked;
		test = new TypingTest({
			durationMs: null,
			makeText: () => lessonWords(letters, Math.random).join(' ')
		});
	}

	function begin() {
		program = { layout: choice, translate, startedAt: Date.now(), completedOn: [] };
		saveProgram(program);
		track('switch_started', { layout: choice, translate });
		startLesson();
	}

	function end() {
		saveProgram(null);
		program = null;
		test?.destroy();
		test = null;
		confirmingEnd = false;
	}

	// Only a lesson finishing triggers this; recording it changes the day, which mustn't.
	$effect(() => {
		if (test?.phase !== 'finished' || !test.stats) return;
		const finished = test;
		untrack(() => record(finished));
	});

	async function record(finished: TypingTest) {
		if (!program || !today) return;
		const { layout: id } = program;
		const day = today.day;
		const saved = await saveTypingTest(finished, {
			mode: 'switch',
			layout: id,
			source: { kind: 'switch', layout: id, day }
		});
		if (saved) lessons = [...lessons, saved];
		program = completeToday(program, Date.now());
		saveProgram(program);
		track('switch_lesson_completed', {
			layout: id,
			day,
			wpm: Math.round(finished.stats!.wpm),
			accuracy: Math.round(finished.stats!.accuracy * 1000) / 1000
		});
		await tick();
		summary?.focus({ preventScroll: true });
	}

	/** Each day's best lesson on the current program's layout. */
	const history = $derived.by(() => {
		const best: Record<number, number> = {};
		for (const s of lessons) {
			if (s.source.kind !== 'switch' || s.source.layout !== program?.layout) continue;
			best[s.source.day] = Math.max(best[s.source.day] ?? 0, s.stats.wpm);
		}
		return Object.entries(best)
			.map(([day, wpm]) => [Number(day), wpm] as const)
			.sort(([a], [b]) => a - b);
	});
</script>

{#if loaded && !program}
	<section class="flex max-w-2xl flex-col gap-8 pt-6">
		<header class="flex flex-col gap-3">
			<p class="text-xs font-semibold tracking-widest text-accent uppercase">Switch layouts</p>
			<h1 class="text-3xl leading-snug font-semibold text-balance">
				Learn a new keyboard layout in {PROGRAM_DAYS} days
			</h1>
			<p class="leading-relaxed text-subtle">
				One short lesson a day. You start on the new layout’s home row and unlock the other letters
				a few at a time, always typing real words.
			</p>
		</header>

		<fieldset class="flex flex-col gap-2">
			<legend class="mb-2 font-semibold">Which layout?</legend>
			{#each TARGETS as id (id)}
				<label class="flex items-center gap-2">
					<input type="radio" bind:group={choice} value={id} class="accent-(--color-accent)" />
					{LAYOUTS[id].name}
				</label>
			{/each}
		</fieldset>

		<fieldset class="flex flex-col gap-2">
			<legend class="mb-2 font-semibold">Your computer</legend>
			<label class="flex items-start gap-2">
				<input
					type="radio"
					bind:group={translate}
					value={true}
					class="mt-1 accent-(--color-accent)"
				/>
				<span>
					Keep my current layout for now
					<span class="block text-sm text-subtle"
						>Lessons translate each key you press, so you can learn {LAYOUTS[choice].name} before switching
						your computer.</span
					>
				</span>
			</label>
			<label class="flex items-start gap-2">
				<input
					type="radio"
					bind:group={translate}
					value={false}
					class="mt-1 accent-(--color-accent)"
				/>
				<span>
					My computer is already set to {LAYOUTS[choice].name}
				</span>
			</label>
		</fieldset>

		<div>
			<button
				class="rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
				onclick={begin}>Start day 1</button
			>
		</div>
	</section>
{:else if program && today && layout && test}
	<section class="flex flex-col gap-6 pt-6">
		<header class="flex flex-col gap-1">
			<p class="text-xs font-semibold tracking-widest text-accent uppercase">
				{layout.name} · day {today.day} of {PROGRAM_DAYS}
			</p>
			<p class="text-sm text-subtle">
				{#if fresh.length}
					New today: <strong class="font-mono text-ink">{fresh.join(' ')}</strong>.
				{/if}
				{program.translate
					? `Keys are translated to ${layout.name} for you.`
					: `Type with your computer set to ${layout.name}.`}
				{today.doneToday ? 'Today’s lesson is done; extra practice is welcome.' : ''}
			</p>
		</header>

		<div class="max-w-2xl"><KeyMap {layout} {unlocked} {fresh} /></div>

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
				<p class="text-sm text-subtle">
					{today.day >= PROGRAM_DAYS
						? `That’s the whole programme. ${layout.name} is yours now; keep it up with daily practice.`
						: `Day ${today.day} is done. Come back tomorrow for day ${today.day + 1}.`}
				</p>
				<div>
					<button
						class="rounded-md bg-ink px-5 py-2 text-sm font-medium text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
						onclick={startLesson}>Practise again</button
					>
				</div>
			</div>
		{:else}
			{#key test}
				<TypingSurface
					{test}
					remap={program.translate ? layout : undefined}
					label="Lesson: type the words shown on {layout.name}"
				/>
			{/key}
		{/if}

		{#if history.length}
			<section class="flex max-w-md flex-col gap-2">
				<h2 class="text-sm font-semibold">Your lessons</h2>
				<table class="w-full text-left text-sm tabular-nums">
					<thead class="text-xs text-subtle">
						<tr
							><th class="py-1 font-medium">Day</th><th class="py-1 text-right font-medium"
								>Best wpm</th
							></tr
						>
					</thead>
					<tbody>
						{#each history as [day, wpm] (day)}
							<tr class="border-t border-(--hairline)">
								<td class="py-1">{day}</td>
								<td class="py-1 text-right">{Math.round(wpm)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</section>
		{/if}

		<div class="flex items-center gap-3 text-sm">
			{#if confirmingEnd}
				<span class="text-subtle">End the programme? Your lesson history stays.</span>
				<button class="font-medium text-error hover:underline" onclick={end}>End it</button>
				<button class="text-subtle hover:text-ink" onclick={() => (confirmingEnd = false)}
					>Keep going</button
				>
			{:else}
				<button class="text-subtle hover:text-ink" onclick={() => (confirmingEnd = true)}
					>End programme</button
				>
			{/if}
		</div>
	</section>
{/if}
