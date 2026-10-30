import { LAYOUTS, type LayoutId } from '#lib/engine/index.ts';
import { PROGRAM_DAYS } from './program.ts';

/** A layout-switch program in progress, kept in this browser. */
export interface SwitchProgram {
	layout: LayoutId;
	/** True to type the new layout by translating keys, before the computer is switched. */
	translate: boolean;
	startedAt: number;
	/** Local dates (`toDateString`) on which a day's lesson was finished. */
	completedOn: string[];
}

const KEY = 'keyxray:switch-program';

// Storage can be unavailable (private windows, blocked site data), so every access is guarded.

export function loadProgram(): SwitchProgram | null {
	try {
		const stored = JSON.parse(localStorage.getItem(KEY) ?? 'null');
		if (stored && stored.layout in LAYOUTS && Array.isArray(stored.completedOn)) return stored;
	} catch {
		// No program, then.
	}
	return null;
}

export function saveProgram(program: SwitchProgram | null): void {
	try {
		if (program) localStorage.setItem(KEY, JSON.stringify(program));
		else localStorage.removeItem(KEY);
	} catch {
		// The program just won't be remembered.
	}
}

/** Today's day of the program, 1-based, and whether today's lesson is already done. */
export function programDay(
	program: SwitchProgram,
	now: number
): { day: number; doneToday: boolean } {
	const doneToday = program.completedOn.includes(new Date(now).toDateString());
	const completed = program.completedOn.length;
	return { day: Math.min(doneToday ? completed : completed + 1, PROGRAM_DAYS), doneToday };
}

/** Records today's lesson, once per calendar day. */
export function completeToday(program: SwitchProgram, now: number): SwitchProgram {
	const today = new Date(now).toDateString();
	return program.completedOn.includes(today)
		? program
		: { ...program, completedOn: [...program.completedOn, today] };
}
