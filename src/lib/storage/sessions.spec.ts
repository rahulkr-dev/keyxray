import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { computeStats, TypingSession } from '#lib/engine/index.ts';
import { typeInto } from '#lib/engine/testing.ts';
import { localDb } from './db';
import { countSessions, loadSessions, saveSession, type NewSession } from './sessions';

function finishedSession(text: string, startedAt: number): NewSession {
	const session = new TypingSession(text);
	const end = typeInto(session, text);
	return {
		startedAt,
		mode: 'test',
		layout: 'qwerty',
		source: { kind: 'words' },
		text,
		stats: computeStats(session.log, session.states, session.elapsedAt(end)),
		log: session.log
	};
}

beforeEach(async () => {
	await localDb()!.sessions.clear();
});

describe('sessions', () => {
	it('saves a session with its keystroke log, marked as not yet synced', async () => {
		const saved = await saveSession(finishedSession('hello', 1000));

		expect(saved).toMatchObject({ synced: 0, text: 'hello' });
		const [loaded] = await loadSessions();
		expect(loaded.id).toBe(saved!.id);
		expect(loaded.log).toHaveLength(5);
		expect(loaded.log[1]).toMatchObject({ key: 'e', expected: 'e', index: 1 });
	});

	it('counts sessions by mode', async () => {
		await saveSession(finishedSession('one', 1000));
		await saveSession({ ...finishedSession('two', 2000), mode: 'drill' });

		expect(await countSessions('test')).toBe(1);
		expect(await countSessions('race')).toBe(0);
	});

	it('loads sessions oldest first', async () => {
		await saveSession(finishedSession('later', 2000));
		await saveSession(finishedSession('earlier', 1000));

		expect((await loadSessions()).map((s) => s.text)).toEqual(['earlier', 'later']);
	});
});
