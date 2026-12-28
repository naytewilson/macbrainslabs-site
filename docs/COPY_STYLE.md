# How this site is written

MacBrains Labs is one person's research notebook, so the site is written the way I talk: first person and plain. This page is for anyone (person or agent) editing the copy.

## Voice

- **I, not we.** This is my work. Say so. When AI agents did part of it, say that plainly too.
- **Whole sentences, uneven lengths.** Join thoughts that belong together. A run of very short sentences with the same beat reads like a machine wrote it, and so do fragments used for effect.
- **Contractions.** I'm, don't, didn't, wasn't, it's.
- **Plain words first, then the exact term.** "the compiler's plan (MLComputePlan)". After that, use the exact term.
- **Headings say what the section is about.** "LFM2.5 fails parity once its layers are chained", not "Every slice passed. The chain didn't."
- **Say a limit once.** Put it where it matters, in an ordinary sentence or a margin note. "I was wrong about X" is a perfectly good sentence.
- **No hype and no slogans.** No taglines and no "X is not Y" triplets. No "unlock", "seamless", "cutting-edge" or "delve".
- **No em dashes.** Use a full stop or a comma.

## Patterns that keep creeping back

The word list below can't catch these, so read for them:

- Two-beat headings ("X passed. Y diverged.") and questions in threes.
- Stacks of "It isn't X. It doesn't Y." One "not Y" clause usually does it.
- A "what this doesn't prove" box after every finding.
- Sentences about the writing itself ("the limits are part of the work, not footnotes") and neat lines that wrap up a paragraph.
- The same caveat or introduction on every page.

## How it looks

Black ground, near-white text, and no accent colour: colour is light, and it falls on what is live or being touched. It stays at the top, in the charts and at the foot, never behind the reading. Columns split 1 : 1.618. No cards, stat blocks, badges, pill labels or accordions. Figures are drawn in short dashes, like Notch. If a block would look the same on any other site, write it as a paragraph instead.

## What never changes in a rewrite

- Any number, unit, date, version, DOI, ORCID, hash or ID (N/001, E/001, MBL-2026-001), and any model name, file name or link.
- What a claim covers. A rewrite can make a claim clearer or more careful. It never makes one stronger.
- Every caveat. If the source says something wasn't validated, the new wording says so too.
- Code, raw tool output and measured table values.

## The gate

`node scripts/check-copy.mjs` scans the visible prose of every hand-written page against `scripts/slop-wording.json`. That database holds wording researched as typical of machine-generated text, and every entry cites its sources. Entries marked `block` fail CI. Entries marked `warn` can be the right technical word, so they're only reported (`--warn` shows them).

Two exceptions are skipped on purpose. Code and tool output aren't prose. The archival publication records (`/publications/` and `/research/records/`) are rendered verbatim from verified release metadata, so their wording is fixed upstream.

Before changing copy, also run `node scripts/check-site.mjs`. Some text is bound to structured data: a note's `<h1>` must match its TechArticle `headline`. Page titles feed the share cards, so changing a `<title>` means regenerating them.
