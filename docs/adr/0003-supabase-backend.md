# ADR 0003: Supabase as the backend

- **Status:** Accepted
- **Date:** 2026-10-29

## Context

For the MVP, the backend needs authentication, a relational database for stats and progress, file storage for keystroke logs, and per-user access control. We want to avoid building and running a custom API server.

## Options considered

| Option                             | Pros                                                                                                                           | Cons                                                     |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| **Supabase**                       | Postgres, auth, storage, and row-level security in one service; generous free tier; no lock-in because it is standard Postgres | Edge functions are less mature than a full server        |
| Firebase                           | Mature; real-time sync                                                                                                         | NoSQL makes stats queries awkward; strong vendor lock-in |
| Custom Node API + managed Postgres | Full control                                                                                                                   | More code to write and more infrastructure to run        |

## Decision

Use Supabase for auth, Postgres, and storage. A small number of SvelteKit server routes cover share images, URL and EPUB import, and Stripe webhooks.

## Consequences

- We ship faster and need no servers to manage.
- If we outgrow Supabase, the database can move to any Postgres host.
