# Documentation

| Document                                              | Question it answers                        | Status  |
| ----------------------------------------------------- | ------------------------------------------ | ------- |
| [Product Requirements (PRD)](product/prd.md)          | What are we building, for whom, and why?   | Draft   |
| [Roadmap](product/roadmap.md)                         | What ships when, and how do we measure it? | Draft   |
| [Tech Design](engineering/tech-design.md)             | How will we build it?                      | Draft   |
| [Setup: sign-ups and analytics](engineering/setup.md) | How do we switch on Supabase and PostHog?  | Draft   |
| [Architecture Decision Records](adr/)                 | Why did we choose X over Y?                | Ongoing |

## Conventions

- Each document begins with a header block: status, owner, and last updated.
- Status moves from **Draft** to **In review** to **Approved**. When a document no longer applies, it is marked **Superseded**.
- Each significant technical decision gets its own ADR, numbered in order (`0001-…`, `0002-…`). An ADR is never edited after it is accepted. A new ADR supersedes it instead.
