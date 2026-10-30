# Setup: email sign-ups and analytics

|                  |             |
| ---------------- | ----------- |
| **Status**       | Draft       |
| **Owner**        | Engineering |
| **Last updated** | 2026-10-30  |

Both integrations are optional. With no configuration the app runs fully:

| Integration         | Unconfigured in development                       | Unconfigured in production                      |
| ------------------- | ------------------------------------------------- | ----------------------------------------------- |
| Email sign-ups      | Form succeeds; the server logs that nothing saved | Form says sign-ups aren't open yet              |
| Analytics (PostHog) | Events are printed to the browser console         | No events are sent; PostHog is never downloaded |

Variables are declared and validated in `src/env.ts`. Copy `.env.example` to `.env` for local development; in production set them as Cloudflare Pages environment variables.

## Email sign-ups (Supabase)

1. Create a Supabase project.
2. Run `supabase/migrations/0001_waitlist.sql` in the SQL editor (or `supabase db push`). It creates the `waitlist` table with row-level security that lets the public key **insert only**: it cannot read, change or delete sign-ups.
3. In **Project Settings → API**, copy:
   - the project URL → `SUPABASE_URL`
   - the **publishable** key (`sb_publishable_…`; older projects call it the anon key) → `SUPABASE_KEY`

   Supabase's **Connect** panel may show these as `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Use the values under this app's names; only the server reads them, so they need no `PUBLIC_` prefix.

   Do **not** use the service-role (secret) key. The app doesn't need it, and the table's security depends on the app using the limited key.

4. View sign-ups in **Table Editor → waitlist**. The `source` column shows which prompt people joined from. Phase 0 sign-ups came from `xray` and `read`; the form now appears only on `/waitlist` (`waitlist-page`).

The form posts to a server action (`src/routes/waitlist/+page.server.ts`), which validates the address and drops submissions that fill a hidden honeypot field. It works without JavaScript. There is no rate limiting yet; add a Cloudflare rate-limiting rule on `POST /waitlist` before a large launch.

## Analytics (PostHog)

1. Create a PostHog project (US or EU cloud).
2. **Enable cookieless mode in the project settings.** The app runs PostHog with `cookieless_mode: 'always'`, and PostHog ignores cookieless events from projects where it is off.
3. Copy the project API key → `POSTHOG_KEY`, and set `POSTHOG_HOST` to `https://eu.i.posthog.com` for an EU project.

### Privacy trade-off

Cookieless mode stores nothing in the visitor's browser, so no consent banner is needed in most jurisdictions. In exchange, PostHog cannot recognise a visitor across days. Return visits are measured through the reading funnel instead (`part_completed.book_part` shows how far into the book people get). Switching to identified tracking means changing `cookieless_mode` to `'on_reject'` and adding a consent banner.

### Events

Defined, with their properties, in `src/lib/analytics/events.ts`. They map to the exit criteria in the [roadmap](../product/roadmap.md):

| Question                       | Events                                                   |
| ------------------------------ | -------------------------------------------------------- |
| Do people finish the test?     | `test_completed` ÷ `test_started`                        |
| Is the X-Ray worth sharing?    | `xray_shared` ÷ `test_completed` where `has_xray`        |
| Do people activate?            | `practice_completed` where `first` ÷ `test_started`      |
| Where does practice lose them? | `practice_step_completed` by `step` ÷ `practice_started` |
| Do readers get past chapter 3? | `part_completed` by `book` and `book_part`               |
| Which books do people start?   | `book_viewed` and `part_started` by `book`               |
| Do people want updates?        | `email_submitted` where `outcome` is `joined`            |

Day-7 retention, a Phase 1 exit criterion, can't be measured in cookieless mode, because visits on different days aren't linked (see the trade-off above).

Email addresses and typed text are never sent to analytics.

## End-to-end tests and `.env`

The Playwright preview server runs with `CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV=false`, so a local `.env` holding real credentials is ignored and tests never post sign-ups or analytics to the real projects. `npm run dev` still reads `.env`.
