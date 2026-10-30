# Setup: analytics

|                  |             |
| ---------------- | ----------- |
| **Status**       | Draft       |
| **Owner**        | Engineering |
| **Last updated** | 2026-10-30  |

Analytics are optional. With no configuration the app runs fully: in development events are printed to the browser console, and in production none are sent and PostHog is never downloaded.

Variables are declared and validated in `src/env.ts`. Copy `.env.example` to `.env` for local development; in production set them as Cloudflare Pages environment variables.

## Retired: the waitlist (Supabase)

Phase 0 collected email addresses for the daily plan through a waitlist form. The plan now exists, so the form, its page and its server code have been removed, and the app no longer reads `SUPABASE_URL` or `SUPABASE_KEY`.

The `waitlist` table in Supabase still holds those sign-ups; its schema is in `supabase/migrations/0001_waitlist.sql`. The people in it asked to hear when the daily plan was ready, so tell them it is live before deleting anything. Optional accounts, coming later, will use Supabase again.

## Analytics (PostHog)

1. Create a PostHog project (US or EU cloud).
2. **Enable cookieless mode in the project settings.** The app runs PostHog with `cookieless_mode: 'always'`, and PostHog ignores cookieless events from projects where it is off.
3. Copy the project API key → `POSTHOG_KEY`, and set `POSTHOG_HOST` to `https://eu.i.posthog.com` for an EU project.

### Privacy trade-off

Cookieless mode stores nothing in the visitor's browser, so no consent banner is needed in most jurisdictions. In exchange, PostHog cannot recognise a visitor across days. Return visits are measured through the reading funnel instead (`part_completed.book_part` shows how far into the book people get). Switching to identified tracking means changing `cookieless_mode` to `'on_reject'` and adding a consent banner.

### Events

Defined, with their properties, in `src/lib/analytics/events.ts`. They map to the exit criteria in the [roadmap](../product/roadmap.md):

| Question                       | Events                                                                                                                  |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Do people finish the test?     | `test_completed` ÷ `test_started`                                                                                       |
| Is the X-Ray worth sharing?    | `xray_shared` ÷ `test_completed` where `has_xray`                                                                       |
| Do people activate?            | `practice_completed` where `first` ÷ `test_started`                                                                     |
| Where does practice lose them? | `practice_step_completed` by `step` ÷ `practice_started`                                                                |
| Do readers get past chapter 3? | `part_completed` by `book` and `book_part`                                                                              |
| Which books do people start?   | `book_viewed` and `part_started` by `book`                                                                              |
| Which Phase 2 modes get used?  | `race_finished`, `rhythm_completed`, `code_completed`, `language_completed`, `switch_lesson_completed`, `text_imported` |

Day-7 retention, a Phase 1 exit criterion, can't be measured in cookieless mode, because visits on different days aren't linked (see the trade-off above).

Email addresses and typed text are never sent to analytics.

## End-to-end tests and `.env`

The Playwright preview server runs with `CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV=false`, so a local `.env` holding real credentials is ignored and tests never post sign-ups or analytics to the real projects. `npm run dev` still reads `.env`.

## Web page import

`POST /api/page` fetches a public web page for the "add a text" form (`src/lib/server/fetch-page.ts`). It answers only requests from the site's own pages, refuses private and internal addresses (redirects included) and non-standard ports, and caps pages at 2 MB and 10 seconds. It has no rate limit of its own; add a Cloudflare rate-limiting rule on `POST /api/page` before a large launch.
