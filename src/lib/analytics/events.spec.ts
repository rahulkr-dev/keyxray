import { describe, expect, it } from 'vitest';
import { createAnalytics, type AnalyticsClient } from './events';

function fakeClient() {
	const captured: [string, object][] = [];
	const client: AnalyticsClient = { capture: (event, props) => captured.push([event, props]) };
	return { client, captured };
}

describe('createAnalytics', () => {
	it('holds events until the client loads, then sends them in order', async () => {
		const { client, captured } = fakeClient();
		let resolve!: (c: AnalyticsClient) => void;
		const track = createAnalytics(() => new Promise((r) => (resolve = r)));

		track('test_started', { layout: 'qwerty' });
		track('book_viewed', { book: 'test', parts_completed: 2 });
		expect(captured).toEqual([]);

		resolve(client);
		await Promise.resolve();
		await Promise.resolve();

		expect(captured.map(([event]) => event)).toEqual(['test_started', 'book_viewed']);
	});

	it('sends straight away once loaded', async () => {
		const { client, captured } = fakeClient();
		const track = createAnalytics(() => Promise.resolve(client));
		await new Promise((r) => setTimeout(r));

		track('xray_shared', { method: 'copy' });

		expect(captured).toEqual([['xray_shared', { method: 'copy' }]]);
	});

	it('drops events when analytics is not configured', () => {
		const track = createAnalytics(null);

		expect(() => track('test_started', { layout: 'qwerty' })).not.toThrow();
	});

	it('stops queueing if the client fails to load', async () => {
		const track = createAnalytics(() => Promise.reject(new Error('blocked')));
		await new Promise((r) => setTimeout(r));

		expect(() => track('test_started', { layout: 'qwerty' })).not.toThrow();
	});
});
