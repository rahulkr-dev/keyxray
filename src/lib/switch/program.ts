import { COMMON_WORDS, KEY_ROWS, randomWords, type Layout } from '#lib/engine/index.ts';

/** A layout switch takes a month of daily lessons. */
export const PROGRAM_DAYS = 30;
/** The first days stay on the home row; the last days use the whole alphabet. */
const HOME_ROW_DAYS = 3;
const FULL_ALPHABET_DAYS = 3;
const LESSON_WORDS = 50;
/** English letters, most frequent first: the order letters beyond the home row unlock in. */
const FREQUENCY = 'etaoinshrdlcumwfgypbvkjxqz';

/** The letters on `layout`'s home row, where every lesson starts. */
function homeRowLetters(layout: Layout): string[] {
	return KEY_ROWS[2]
		.map((code) => layout.charAt(code, false))
		.filter((char): char is string => !!char && /^[a-z]$/.test(char));
}

/**
 * The order a typist learns `layout`'s letters in: its home-row letters first, then the
 * rest from most to least common in English.
 */
export function unlockOrder(layout: Layout): string[] {
	const home = homeRowLetters(layout);
	return [...home, ...[...FREQUENCY].filter((char) => !home.includes(char))];
}

/** The letters unlocked on `day` (1-based), in unlock order. */
export function unlockedLetters(layout: Layout, day: number): string[] {
	const order = unlockOrder(layout);
	const home = homeRowLetters(layout).length;
	const rampDays = PROGRAM_DAYS - HOME_ROW_DAYS - FULL_ALPHABET_DAYS;
	const ramp = Math.min(Math.max(day - HOME_ROW_DAYS, 0), rampDays);
	return order.slice(0, home + Math.round((ramp / rampDays) * (order.length - home)));
}

/** Letters that first appear on `day`. */
export function newLettersOn(layout: Layout, day: number): string[] {
	const before = new Set(unlockedLetters(layout, day - 1));
	return day <= 1 ? [] : unlockedLetters(layout, day).filter((char) => !before.has(char));
}

/** Common words made only of `letters`, so a lesson never asks for a key not yet learned. */
export function lessonWords(letters: readonly string[], random: () => number): string[] {
	const allowed = new Set(letters);
	const pool = COMMON_WORDS.filter((word) => [...word].every((char) => allowed.has(char)));
	return pool.length ? randomWords(LESSON_WORDS, random, pool) : [];
}
