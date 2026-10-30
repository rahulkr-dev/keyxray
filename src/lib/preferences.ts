import { LAYOUTS, type LayoutId } from '#lib/engine/index.ts';

const LAYOUT_KEY = 'keyxray:layout';
const ACCENTS_OPTIONAL_KEY = 'keyxray:accents-optional';

// Storage can be unavailable (private windows, blocked site data), so every access is guarded.

export function loadLayout(): LayoutId {
	try {
		const stored = localStorage.getItem(LAYOUT_KEY);
		if (stored && stored in LAYOUTS) return stored as LayoutId;
	} catch {
		// Fall back to the default.
	}
	return 'qwerty';
}

export function saveLayout(id: LayoutId): void {
	try {
		localStorage.setItem(LAYOUT_KEY, id);
	} catch {
		// Not remembering the choice is acceptable.
	}
}

/** Whether language mode accepts letters typed without their accents. */
export function loadAccentsOptional(): boolean {
	try {
		return localStorage.getItem(ACCENTS_OPTIONAL_KEY) === 'true';
	} catch {
		return false;
	}
}

export function saveAccentsOptional(optional: boolean): void {
	try {
		localStorage.setItem(ACCENTS_OPTIONAL_KEY, String(optional));
	} catch {
		// Not remembering the choice is acceptable.
	}
}
