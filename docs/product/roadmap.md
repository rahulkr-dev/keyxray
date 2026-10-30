# Roadmap

|                  |            |
| ---------------- | ---------- |
| **Status**       | Draft      |
| **Owner**        | Product    |
| **Last updated** | 2026-10-30 |

See the [PRD](prd.md) for feature definitions.

## Phase 0: Validate (weeks 1–2)

**Goal:** Prove that people want a diagnosis of their typing.

- [x] Standalone Keyboard X-Ray test (no accounts)
- [x] Shareable X-Ray result image
- [x] Email signup form
- [x] One free public-domain book, split into chapters
- [ ] Launch posts on r/typing, r/Colemak, Hacker News, and developer Discords

**Exit criteria:**

- Test completion rate > 60%
- Share rate > 5%
- Measure how many users read past chapter 3 of the free book

## Phase 1: MVP (weeks 3–8)

**Goal:** Deliver a complete core loop of diagnosis, prescription, and practice.

- [x] Typing engine: precise timing, IME and dead-key handling, a finger map for each layout
- [x] Raw keystroke log saved for every session
- [x] Keyboard X-Ray report
- [x] Prescription engine v1: weak-bigram scoring, a filtered word list, and simple spaced repetition
- [x] Daily session flow: warm-up → drill → passage → test
- [x] Library of 10 public-domain books with a bookshelf
- [x] Progress chart
- [ ] Local-first storage, with an optional account for syncing (local storage done; accounts and sync to come)

**Not included:** social features, payments, rhythm mode.

**Exit criteria:**

- Activation > 40%
- D7 retention > 20%

## Phase 2: Retention (weeks 9–14)

- [x] Rhythm mode
- [x] Ghost replay
- [x] Plateau detection and automatic protocol switching
- [x] Adaptive passage selection, based on each passage's bigram coverage
- [x] Bring your own text: paste, URL, and EPUB import
- [x] Code mode
- [x] Language mode (first two languages: Spanish and French)
- [x] Layout-switch programs (for example, a 30-day Colemak transition)

**Exit criteria:**

- D30 retention > 12%
- North-star improvement rate established as a baseline

## Phase 3: Monetize and expand (month 4+)

- [ ] Pro plan through Stripe
- [ ] Domain vocabulary packs
- [ ] Reading circles: groups type the same book on a schedule
- [ ] Original serialized stories
- [ ] Team and bootcamp plans
- [ ] Opt-in browser extension that measures real-world typing
