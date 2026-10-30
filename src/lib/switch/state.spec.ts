import { describe, expect, it } from 'vitest';
import { completeToday, programDay, type SwitchProgram } from './state';

const DAY = 86_400_000;
const START = new Date(2026, 9, 1, 9).getTime();
const program: SwitchProgram = {
	layout: 'colemak',
	translate: true,
	startedAt: START,
	completedOn: []
};

describe('programDay', () => {
	it('counts days by lessons finished, one per calendar day', () => {
		expect(programDay(program, START)).toEqual({ day: 1, doneToday: false });

		const afterOne = completeToday(program, START);
		expect(programDay(afterOne, START + 1000)).toEqual({ day: 1, doneToday: true });
		expect(completeToday(afterOne, START + 1000)).toBe(afterOne);

		// Skipping days doesn't skip lessons.
		expect(programDay(afterOne, START + 5 * DAY)).toEqual({ day: 2, doneToday: false });
	});

	it('stops at the last day', () => {
		const done = { ...program, completedOn: Array.from({ length: 30 }, (_, i) => `day ${i}`) };

		expect(programDay(done, START).day).toBe(30);
	});
});
