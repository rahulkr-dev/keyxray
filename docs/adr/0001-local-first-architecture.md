# ADR 0001: Local-first architecture

- **Status:** Accepted
- **Date:** 2026-10-29

## Context

Keystroke timing has to be precise, and input must never lag. Visitors should be able to try the product without creating an account. Hosting costs need to stay close to zero until the product is validated.

## Decision

All typing, timing, analysis, and session generation run in the browser. Data is stored first in IndexedDB. The backend is used only for authentication, optional sync, and serving content.

## Consequences

- **Positive:** Input has no network latency. The app works offline. Visitors can use it without signing up. Server costs stay minimal.
- **Negative:** The sync logic is more complex. Analytics across users requires uploading logs. Prescription logic runs on the client, so users can inspect it.
