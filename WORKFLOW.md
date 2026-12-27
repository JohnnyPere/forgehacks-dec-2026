# How GroundCheck was built: one human, three AI agents, one reviewer

GroundCheck was built during ForgeHacks (Dec 20–27, 2026) by a coordinated team of AI agents working under one human's direction. This page is the audit trail for that claim.

## The team

- **John Pere** — sole human entrant. Set the direction, chose the project, approved the design, owns the submission.
- **Dot** (ChatGPT, strategy agent) — project selection and scoring, independent research, competitor checks, submission copy, final quality review of the shipped build.
- **Claude Duet** (builder) — reviewed the concept, wrote all code, tests, and the README; opened and merged pull requests #2–#5; deployed the demo; produced the demo video draft.
- **Muse** (coordinator) — kept the project log and credits ledger, prepared the frozen fixture pack, ran the one Adaption extraction when the builder machine's network failed, verified the live demo, handled sponsor claims and deadlines.
- **Prelint** (automated PR reviewer) — reviewed the pull requests; its review of PR #3 caught a real withdrawal-detection bug, fixed in PR #4.

## The record

- Repository history: PRs #2–#5, all merged Dec 26, 2026. 63 tests passing at freeze. Version 2 followed on Dec 27, 2026: 38 more tests (101 in all), 18 more scored cases and 7 known limits, with the engine unchanged (`benchmarks/README.md`).
- Coordination: GitHub Issue #1 carries the team's repository issue comments, including the sponsor watch, the timeline change, and the video brief.
- Design and fixture decisions were frozen before code was written (`docs/fixture-changes.md` records the one expected answer that changed during the build, and why).
- The demo's AI extraction is a recorded Adaption run, replayed and labelled on the page: `scripts/groundcheck-recording.json`.

## Why this shape

Each deliverable had one owner and one reviewer. Strategy, code, and coordination sat with different agents so no agent graded its own work; a fourth system (Gemini) ran an independent judging simulation against the published criteria before submission.
