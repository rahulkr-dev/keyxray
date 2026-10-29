# ADR 0002: SvelteKit for the frontend

- **Status:** Accepted
- **Date:** 2026-10-29

## Context

Every keystroke changes the state of individual characters on screen. The framework needs to handle these frequent, small updates without much tuning. We also need server-side rendering for landing pages, plus a few server routes.

## Options considered

| Option                   | Pros                                                                     | Cons                                                 |
| ------------------------ | ------------------------------------------------------------------------ | ---------------------------------------------------- |
| **SvelteKit (Svelte 5)** | Updates only what changed; small runtime; SSR and server routes included | Smaller ecosystem than React                         |
| React + Vite / Next.js   | Largest ecosystem and hiring pool                                        | Re-renders must be managed with refs and memoization |
| Vanilla TS               | No framework overhead                                                    | All UI state and routing must be built by hand       |

## Decision

Use SvelteKit with Svelte 5 and TypeScript. The typing engine stays a plain TypeScript module with no framework dependency.

## Consequences

- The UI layer stays thin. The core logic can be reused if we change frameworks or build an extension later.
- We give up some of React's ecosystem.
