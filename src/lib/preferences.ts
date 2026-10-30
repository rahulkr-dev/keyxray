import { LAYOUTS, type LayoutId } from '#lib/engine/index.ts';

const LAYOUT_KEY = 'keyxray:layout';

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
