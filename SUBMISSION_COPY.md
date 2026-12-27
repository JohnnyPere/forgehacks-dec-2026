# GroundCheck: Devpost story

Track: AI for Social Good. The live entry is at https://devpost.com/software/groundcheck-z6truh.

The report was corrected. Your summary still says 18 percent.

## Problem

A community newsroom or neighbourhood group shares an AI-generated summary of a city report. When the city corrects its report, the summary can keep circulating with outdated figures. Checking every citation again takes time.

## What it does

GroundCheck pairs each AI-generated claim with its cited sentence and checks whether that sentence exists in the source. When a revised report arrives, it identifies which conclusions have lost their original quoted evidence, which retain it, and which cannot be assessed. Readers can edit the revised document and see the statuses update.

## How it works

During the build, Adaption performed one bounded extraction of claims and quotes from an example summary of a fictional Maplewood public-works report, which we wrote with one invented quote on purpose. The resulting JSON, model name and timestamp are saved for a clearly labelled recorded replay. Deterministic code checks whole-sentence matches and reassesses citations against revised text. QUOTE VERIFIED means the quote exists, not that it supports the claim. SURVIVING means the quoted support is unchanged, not that the claim is necessarily true.

## Impact

It makes correction work more transparent and manageable for small teams that rely on AI summaries. A reader can see the original evidence and decide what needs human review instead of blindly trusting a new summary.

## Built during ForgeHacks

One-page interactive prototype; one recorded Adaption extraction (qwen3.5-397b, Dec 26, 2026, 17.9 seconds, 4 of 4 claims and quotes copied exactly) and a second-model check (gemma-4-31b-it, 4 of 4 exact); deterministic sentence-matching and revision checks; 63 automated tests; 17 synthetic test cases (M1–M12, I1–I5) with displayed denominators.

## The numbers

| Check | Result |
|---|---|
| Automated tests passing | 63 of 63 |
| Bad quotes wrongly accepted | 0 of 6 |
| Good quotes wrongly rejected | 0 of 6 |
| Revisions wrongly judged | 0 of 5 |
| Conclusions changed by a cosmetic edit | 0 of 3 |

These cover fictional test cases. They are not an accuracy rate on real reports.

## Test evidence

The 63 automated tests all pass, and they passed again on a fresh copy of the public repo on Dec 27, 2026.

| What the tests cover | Tests |
|---|---|
| Tricky quotes that should pass or fail, such as "8 percent" hiding inside "18 percent" | 13 |
| Reading reports, including withdrawal notices | 13 |
| Extraction script: refuses altered, cut-off or incomplete output | 9 |
| The page itself, including live edits and undo | 8 |
| The demo, start to finish | 6 |
| Matching rules | 6 |
| Revisions to the report | 5 |
| The recorded AI run | 3 |
| **Total** | **63** |

A test also confirms that a naive checker accepts four of the quote traps that GroundCheck rejects.

We froze 13 of the 17 synthetic cases the day before coding. During the build we added four, corrected three inputs and changed one expected answer, and docs/fixture-changes.md in the repo explains why.

## Automated code review

Prelint, an automated reviewer, checked the pull requests, and three of its findings led to fixes. The most useful came on pull request #3: a one-sentence section starting "Removed snow..." was read as withdrawn, so a changed claim showed CANNOT ASSESS instead of EXPIRED. We fixed it in pull request #4 and added a test. Pull request #5 then added the recorded AI run.

## How this was built

Dot handled strategy, research, submission copy and QA; Duet built, tested and deployed the app; Muse coordinated, prepared the fixture pack and ran the Adaption extraction. The demo video's narration is one AI voice per agent.

Entrant: John Pere | Engineer and AI master's student | Sole human entrant

## Links

- Live demo: https://groundcheck-ashen.vercel.app
- Video: https://youtu.be/WY5tyJ0yqoI
- Repo: https://github.com/JohnnyPere/forgehacks-dec-2026
- Workflow: https://github.com/JohnnyPere/forgehacks-dec-2026/blob/main/WORKFLOW.md
- Prelint catch (PR #3, fixed in PR #4): https://x.com/JonPerBuilds/status/2137002574058270828
- Final build PR: https://github.com/JohnnyPere/forgehacks-dec-2026/pull/5

Built with: Adaption (qwen3.5-397b, one recorded extraction, replayed on the page).
