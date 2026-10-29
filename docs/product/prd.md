# PRD: Touch-Typing Practice App

|                  |                                                       |
| ---------------- | ----------------------------------------------------- |
| **Status**       | Draft                                                 |
| **Owner**        | Product                                               |
| **Last updated** | 2026-10-29                                            |
| **Working name** | Cadence (coaching engine) + Passage (content library) |

## 1. Problem

Intermediate typists (50–80 WPM) already know how to touch type, but their progress has stalled, and they don't know why. Existing tools leave them without help at this stage:

| Tool                    | Strength                      | Gap                                                   |
| ----------------------- | ----------------------------- | ----------------------------------------------------- |
| Monkeytype              | Polished, minimal speed tests | Measures speed but does not teach                     |
| Keybr                   | Adaptive letter unlocking     | Nonsense words; offers little past the beginner stage |
| TypingClub / typing.com | Structured beginner lessons   | Aimed at kids and schools                             |
| Nitro Type / TypeRacer  | Social racing                 | Rewards rushing and reinforces bad habits             |

A plateau needs a diagnosis, and none of these tools provides one. Typing drills are also boring, so learners quit.

## 2. Vision

> A typing coach, not a typing test. It finds exactly why you're stuck and fixes it in 10 minutes a day, using text worth reading.

The core loop: **Diagnose → Prescribe → Practice → Prove**.

The product has two layers:

- **Cadence** is the coaching engine. It runs keystroke-level diagnosis and prescribes targeted practice. This is the acquisition hook.
- **Passage** is the content library. Practice runs on real books, serialized stories, nonfiction tracks, and foreign-language text. This is what keeps people coming back.

## 3. Target users

| Segment                 | Description                                                   | Priority                 |
| ----------------------- | ------------------------------------------------------------- | ------------------------ |
| Plateaued intermediates | 50–80 WPM, motivated to improve                               | Primary (initial target) |
| Developers              | Type code daily; care about symbols and brackets              | Primary (initial target) |
| Layout switchers        | Moving to Colemak or Dvorak; an active, underserved community | Primary (initial target) |
| Casual self-improvers   | Want a pleasant daily habit                                   | Secondary                |
| Language learners       | Want to practice typing and a language together               | Secondary                |

**Out of scope:** children and school classrooms. TypingClub already dominates that market.

## 4. Key features

### 4.1 Keyboard X-Ray (the hook)

A 60-second test that produces a visual report:

- Speed and accuracy heatmaps for each key and each two-letter combination (bigram)
- Error share for each finger
- A hesitation map showing where the typist pauses before a key
- A rhythm-consistency score

The report leads with **one** specific finding. Example: _"Your `ou` and `ion` are 2× slower than your average."_ It can be shared as an image.

### 4.2 Prescription engine

- Builds a daily 5–10 minute session from the user's weakest bigrams and fingers.
- Drills use **real words** that contain the weak bigrams, never gibberish.
- Weak bigrams return on a spaced-repetition schedule.
- Each session follows this structure: warm-up → targeted drill → applied passage → short test.

### 4.3 Content library (Passage)

- Classic books split into 5-minute chapters, plus short nonfiction tracks and poetry.
- The engine selects passages that exercise the user's weak bigrams, so practice stays adaptive without switching to drills.
- Sessions end at natural breaks in the text, which gives users a reason to return the next day.
- Finished books go on a visual bookshelf.

### 4.4 Rhythm mode

A visual metronome sets the pace. Users alternate between typing just above their comfortable speed and just below it, which trains consistent rhythm.

### 4.5 Bring your own text

- Paste text, enter a URL, or import an EPUB.
- Code mode handles indentation and bracket pairs correctly.
- Domain packs cover medical, legal, and data science vocabulary.

### 4.6 Language mode

- Users type passages in a language they are learning.
- Hovering over a word shows its translation.
- Typing accented characters is taught as part of the lessons.

### 4.7 Ghost replay

Users race a keystroke-by-keystroke replay of their own personal best. There are no public leaderboards.

### 4.8 Honest progress

- "True WPM" counts the time spent correcting errors.
- Trends are shown with confidence ranges.
- The app detects plateaus automatically and switches practice protocols when one appears.
- A goal projection estimates when the user will reach their target speed.

## 5. UX principles

1. **Value before signup.** A first-time visitor goes straight into the 60-second test and sees the X-Ray. Creating an account is optional and offered only after that.
2. **One insight per session.** The full dashboard is available but never shown by default.
3. **A calm typing surface.** The typing screen is distraction-free and fully keyboard-driven: Tab restarts, Esc opens the menu.
4. **The tone of a coach, not a game.** The app rewards accuracy and consistency over raw speed.
5. **Accessible by default.**
   - Error colors are safe for colorblind users.
   - A dyslexia-friendly font option is available.
   - Reduced-motion mode is supported.
   - IME and dead-key input are handled correctly.
   - Supported layouts: QWERTY, AZERTY, QWERTZ, Dvorak, and Colemak.
6. **Respect the user's time.** Sessions are short, and streaks allow rest days.

**Primary journey:**
`Land → 60s test → X-Ray reveal → "Here's your plan" → first session (5 min) → one insight → optional account → daily reminder`

## 6. Success metrics

| Metric         | Definition                                                                                              | Target                               |
| -------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| **North star** | Share of users with a measurable improvement after 14 days (accuracy, true WPM, or weak-bigram latency) | TBD after Phase 0                    |
| Activation     | Completes the X-Ray test **and** the first prescribed session                                           | > 40% of visitors who start the test |
| D7 retention   | Active on day 7                                                                                         | > 25%                                |
| D30 retention  | Active on day 30                                                                                        | > 12%                                |
| Virality       | X-Ray share rate                                                                                        | > 5%                                 |

## 7. Monetization

- **Free:** the X-Ray, daily sessions, the public-domain library, and 30 days of history.
- **Pro (~$5/month):** full history, advanced analytics, code and custom-text practice, layout-switching programs, language mode, and domain packs.
- **Later:** team and bootcamp plans.
- **Never:** ads on the typing surface.

## 8. Risks

| Risk                           | Mitigation                                                                    |
| ------------------------------ | ----------------------------------------------------------------------------- |
| Analytics overwhelm users      | Show one insight per session; details only on demand                          |
| Drills feel boring             | Use real words, the content library, rhythm mode, and a 10-minute session cap |
| Competitors copy the analytics | Compete on coaching depth and on the accumulated keystroke dataset            |
| Browser timing is inaccurate   | Use event timestamps and run cross-browser tests early                        |
| Content licensing              | Launch with public-domain texts only (Project Gutenberg)                      |

## 9. Open questions

- [ ] Final product name
- [ ] Launch with both layers, or with Cadence alone and add Passage in Phase 2?
- [ ] Which two languages should language mode support first?
- [ ] Pro pricing: monthly only, or also annual and lifetime?
