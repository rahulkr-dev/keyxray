import { loadLibrary } from '#lib/library/load.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch }) => ({ library: await loadLibrary(fetch) });
