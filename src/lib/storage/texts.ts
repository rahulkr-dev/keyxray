import { localDb, type UserText } from './db.ts';

// Texts live only in this browser. Failures resolve to empty results, as with sessions.

/** Saves an imported text. Resolves to it, or `null` if it couldn't be saved. */
export async function saveText(text: Omit<UserText, 'id' | 'addedAt'>): Promise<UserText | null> {
	const db = localDb();
	if (!db) return null;
	const record: UserText = { ...text, id: crypto.randomUUID(), addedAt: Date.now() };
	try {
		await db.texts.add(record);
		return record;
	} catch {
		return null;
	}
}

/** Every imported text, newest first. */
export async function loadTexts(): Promise<UserText[]> {
	try {
		return (await localDb()?.texts.orderBy('addedAt').reverse().toArray()) ?? [];
	} catch {
		return [];
	}
}

export async function loadText(id: string): Promise<UserText | null> {
	try {
		return (await localDb()?.texts.get(id)) ?? null;
	} catch {
		return null;
	}
}

export async function deleteText(id: string): Promise<void> {
	try {
		await localDb()?.texts.delete(id);
	} catch {
		// Nothing to undo; the text simply stays.
	}
}
