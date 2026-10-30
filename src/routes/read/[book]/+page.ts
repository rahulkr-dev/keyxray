import { loadBook } from '#lib/library/load.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch, params }) => ({
	book: await loadBook(fetch, params.book)
});
