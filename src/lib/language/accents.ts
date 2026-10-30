import { withoutAccent, type KeystrokeEvent } from '#lib/engine/index.ts';

/** How to type each accented letter or mark on a Mac and with Windows' US International layout. */
export const HOW_TO_TYPE: Record<string, { mac: string; windows: string }> = {
	á: { mac: 'Option+E, then A', windows: "' then A" },
	é: { mac: 'Option+E, then E', windows: "' then E" },
	í: { mac: 'Option+E, then I', windows: "' then I" },
	ó: { mac: 'Option+E, then O', windows: "' then O" },
	ú: { mac: 'Option+E, then U', windows: "' then U" },
	è: { mac: 'Option+`, then E', windows: '` then E' },
	à: { mac: 'Option+`, then A', windows: '` then A' },
	ê: { mac: 'Option+I, then E', windows: '^ then E' },
	â: { mac: 'Option+I, then A', windows: '^ then A' },
	ô: { mac: 'Option+I, then O', windows: '^ then O' },
	î: { mac: 'Option+I, then I', windows: '^ then I' },
	ñ: { mac: 'Option+N, then N', windows: '~ then N' },
	ç: { mac: 'Option+C', windows: "' then C" },
	'¿': { mac: 'Option+Shift+/', windows: 'Right Alt+/' },
	'¡': { mac: 'Option+1', windows: 'Right Alt+1' }
};

const isAccented = (char: string) => withoutAccent(char) !== char;

/**
 * Accented letters and marks in a session, and how many were typed with their accent
 * on the first try.
 */
export function accentsTyped(log: readonly KeystrokeEvent[]): { total: number; exact: number } {
	const attempted = new Set<number>();
	let total = 0;
	let exact = 0;
	for (const event of log) {
		if (event.kind !== 'char' || attempted.has(event.index)) continue;
		attempted.add(event.index);
		if (!isAccented(event.expected)) continue;
		total++;
		if (event.key === event.expected) exact++;
	}
	return { total, exact };
}
