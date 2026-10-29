import type { PageServerLoad } from './$types';

// A server load runs only on the server and its result is sent to the browser, so the
// words rendered on the server are the same ones the browser checks keystrokes against.
export const load: PageServerLoad = () => ({ seed: Math.floor(Math.random() * 2 ** 32) });
