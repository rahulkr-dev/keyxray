# Tech Design: Touch-Typing Practice App

|                  |                                           |
| ---------------- | ----------------------------------------- |
| **Status**       | Draft                                     |
| **Owner**        | Engineering                               |
| **Last updated** | 2026-10-30                                |
| **Related**      | [PRD](../product/prd.md), [ADRs](../adr/) |

## 1. Goals and non-goals

**Goals**

- Keep keystroke handling smooth, with no dropped or delayed input.
- Record keystroke timing as accurately as the browser allows.
- Let users practice without an account, and offline.
- Keep hosting costs near $0 until the product has traction.

**Non-goals (for the MVP)**

- Real-time multiplayer
- Native mobile apps
- Analytics across all users

## 2. Architecture overview

The app is **local-first** ([ADR 0001](../adr/0001-local-first-architecture.md)). Everything time-sensitive happens in the browser. The backend handles only identity, sync, and content.

```
┌──────────────────────── Browser ─────────────────────────┐
│  SvelteKit UI  ──▶  Typing Engine (pure TS)              │
│       │                   │ keystroke events             │
│       │                   ▼                              │
│       │            X-Ray analysis,                       │
│       │            prescription engine                   │
│       ▼                   │                              │
│  IndexedDB (Dexie): sessions, stats, keystroke logs      │
└───────────────┬──────────────────────────┬───────────────┘
                │ sync (when signed in)    │ fetch content
                ▼                          ▼
      Supabase (Auth, Postgres,     Cloudflare R2 / CDN
      Storage for keystroke logs)   (chapter JSON)
```

## 3. Stack

| Layer         | Choice                                                                                                                                                   | Reason                                                                                                                                                                |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend      | SvelteKit + Svelte 5 + TypeScript + Tailwind                                                                                                             | Svelte 5 updates only the characters that change on each keystroke, with low runtime overhead ([ADR 0002](../adr/0002-sveltekit-frontend.md))                         |
| Typing engine | Framework-agnostic TypeScript module                                                                                                                     | Testable on its own; reusable in a future extension or desktop app                                                                                                    |
| Analysis      | Main thread, after the test ends                                                                                                                         | Runs once on a few hundred keystrokes in well under a millisecond, so a Web Worker would add complexity without benefit. Revisit if analysis ever runs during typing. |
| Local storage | IndexedDB via Dexie                                                                                                                                      | Saves instantly, works offline, needs no account                                                                                                                      |
| Backend       | Supabase + SvelteKit server routes                                                                                                                       | Provides auth, Postgres, storage, and row-level security without a custom server ([ADR 0003](../adr/0003-supabase-backend.md))                                        |
| Database      | Postgres                                                                                                                                                 | Holds users, sessions, aggregated stats, progress, and the content catalog                                                                                            |
| Raw logs      | Compressed session files in Supabase Storage                                                                                                             | Keeps the database small while preserving the full dataset                                                                                                            |
| Content       | Part JSON built by `scripts/build-books.ts`; served from the app's static files (about 4 MB for ten books), moving to Cloudflare R2 as the library grows | Static files are cached by the CDN with no extra service; R2 keeps downloads free once there are many books                                                           |
| Hosting       | Cloudflare Pages + Supabase Cloud                                                                                                                        | Global edge network; about $0/month while validating, $25–50/month at early traction                                                                                  |
| Testing       | Vitest + Playwright                                                                                                                                      | Engine tests replay recorded keystrokes; end-to-end tests cover cross-browser input                                                                                   |
| Observability | PostHog + Sentry                                                                                                                                         | Product analytics, feature flags, and error tracking                                                                                                                  |

## 4. Typing engine

- **Input source:** `keydown` events and `beforeinput` events on a hidden, focused input element. Handle `compositionstart` and `compositionend` so IME input and dead keys work.
- **Timing:** read `event.timeStamp`, a high-resolution timestamp the browser captures with the event. Never use `requestAnimationFrame` timing for measurement.
- **Correctness check:** compare `event.key` (the character produced) with the expected character.
- **Finger mapping:** `event.code` (the physical key) goes through a finger map defined for each layout.
- **Rendering:** each character is its own element with a state (`pending | correct | error | corrected`). Only changed characters update.

### Keystroke event schema

```ts
type KeystrokeEvent = {
	t: number; // ms since session start (from event.timeStamp)
	code: string; // physical key, e.g. "KeyF"; empty for IME-composed characters
	key: string; // character produced
	expected: string; // character the user should have typed
	index: number; // position in the text
	kind: 'char' | 'backspace';
};
```

## 5. Data model (Postgres)

| Table              | Key columns                                                                       |
| ------------------ | --------------------------------------------------------------------------------- |
| `profiles`         | `id`, `layout`, `goal_wpm`, `plan`                                                |
| `sessions`         | `id`, `user_id`, `mode`, `started_at`, `wpm`, `true_wpm`, `accuracy`, `log_path`  |
| `bigram_stats`     | `user_id`, `bigram`, `mean_latency_ms`, `error_rate`, `samples`, `next_review_at` |
| `key_stats`        | `user_id`, `code`, `mean_latency_ms`, `error_rate`, `samples`                     |
| `content_items`    | `id`, `track_id`, `title`, `chapter`, `language`, `bigram_profile`                |
| `reading_progress` | `user_id`, `track_id`, `chapter`, `completed_at`                                  |

Row-level security restricts each user to their own rows.

## 6. Local storage

IndexedDB holds two tables (`src/lib/storage/db.ts`):

| Table      | Contents                                                                                                   |
| ---------- | ---------------------------------------------------------------------------------------------------------- |
| `sessions` | Every finished session: mode, layout, source text, stats and the raw keystroke log; `synced` marks uploads |
| `reviews`  | The spaced-repetition schedule: one row per bigram with its Leitner box, due time and last score           |
| `texts`    | Texts the typist imported (pasted, from a file or a web page), split into chapters and parts like a book   |

Reading progress, the layout preference, the accents-optional setting and any layout-switch programme are in `localStorage`. Lessons of a layout-switch programme are stored as sessions but left out of the practice profile, since they are typed on another layout. The prescription engine reads the latest 20 sessions, so habits that have been fixed fade out of the plan.

## 7. Sync strategy

- **Writes:** every write goes to IndexedDB first. When the user is signed in, a background job pushes unsynced sessions to Supabase.
- **Conflicts:** sessions are append-only, so they cannot conflict. For aggregated stats, the server recomputes the values from the session data.

## 8. Testing

- **Unit tests (Vitest):**
  - WPM, true WPM, and accuracy calculations
  - Bigram scoring
  - Spaced-repetition scheduling
- **Replay tests:** recorded keystroke fixtures run through the engine, and the resulting stats are checked against expected values.
- **End-to-end tests (Playwright):** run on Chromium, Firefox, and WebKit, covering IME and dead-key input.

## 9. Open questions

- [ ] Compression format for keystroke logs: gzip JSON or a compact binary format?
- [x] Should we precompute each passage's bigram profile at build time or at upload time? At build time: each book has a `bigrams.json` with every part's counts for its 120 most common letter pairs.
- [ ] How long do we retain logs for users on the free plan?
