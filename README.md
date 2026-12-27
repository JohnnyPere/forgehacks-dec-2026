# GroundCheck

**The report was corrected. Your summary still says 18 percent.**

A community newsroom shares an AI summary of a city report. A week later the city corrects one figure and withdraws a section. The summary keeps circulating. GroundCheck shows which of its claims lost their evidence, which kept it, and which nobody can assess any more.

[Try it](https://groundcheck-ashen.vercel.app). Built solo by John Pere for ForgeHacks December 2026, in the AI for Social Good track.

## What it does

1. **Extracts.** An AI model copies each claim, and the quote it cites, out of a summary. It isn't asked whether anything is true.
2. **Verifies.** Code checks that each quote is one whole sentence of the report. If it isn't, the claim is NOT VERIFIED.
3. **Reassesses.** When the report changes, code follows each verified claim back to its original sentence:

| Status | Meaning |
|---|---|
| SURVIVING | The sentence is still in the report, unchanged. |
| EXPIRED | The sentence changed. Review the claim before sharing it again. |
| CANNOT ASSESS | Its section was withdrawn or is gone. The support is missing, but nothing contradicts the claim. |

A new headline, a reworded introduction or a renamed heading changes nothing.

On the page, press **Publish the correction**, then edit the corrected report yourself and watch the claims respond.

## AI proposes, code decides

```mermaid
flowchart LR
  S[AI summary with cited quotes] -->|one recorded Adaption call| C[Claims and quotes]
  C --> V{Is the quote one whole sentence of the report?}
  R1[Original report] --> V
  V -->|no| N[NOT VERIFIED]
  V -->|yes| L[Claim linked to its sentence]
  L --> A{What happened to that sentence?}
  R2[Corrected report] --> A
  A --> O[SURVIVING, EXPIRED or CANNOT ASSESS]
```

The model never decides a status and never reports a position in the text. Every status comes from deterministic code, so the same report always gives the same answer.

**Matching.** Only whole sentences match, because "8 percent" is hiding inside "18 percent". Before comparing, the code applies Unicode NFC and a short, explicit table for invisible characters, curly quotes, dashes, ellipses and spacing. Letter case and punctuation must match. The one exception is a single final period, which only marks where a sentence ends.

**Reassessment.** The rules run in this order, always against the sentence verified in the original report:

1. The section is marked withdrawn: CANNOT ASSESS.
2. The exact sentence is anywhere in the new version: SURVIVING.
3. The section is missing: CANNOT ASSESS.
4. Anything else: EXPIRED. Changing one word is enough.

## The AI part

One real call to Adaption's API extracted the claims. The page replays [its saved output](scripts/groundcheck-recording.json) and never calls a model itself.

| Recorded run | |
|---|---|
| Model | `qwen3.5-397b`, through Adaption's chat completions API |
| Time | December 26, 2026, 5:54 PM ET |
| Took | 17.9 seconds |
| Result | 4 of 4 claims and quotes copied exactly |

The fourth claim matters most. Its quote is invented, and a helpful model might quietly replace it with a real sentence. This one didn't, but that is a single run. The exact-copy check is what protects the reader.

Muse, one of the agents on this project, made the call through its own Adaption connection. It sent the instructions and summary in `scripts/groundcheck-extract.mjs`, which you can use to repeat the run with your own key. The script makes one call with no retries, asks for a strict JSON format, and saves nothing as a recorded run unless every claim and quote is an exact copy. It also stops after 15 seconds, a limit the recorded run went past, so a repeat may time out. The page repeats the exact-copy check when it loads.

## Tests

`npm test` runs 63 tests. They include 12 quotes and 5 revisions built to fool the checker, with expected answers fixed before the code was written. [Changes from the frozen fixture pack](docs/fixture-changes.md) lists the one answer that changed, and why. The page runs the same cases in your browser and shows the counts.

These are fictional cases. They show that the code follows its rules, not how accurate it would be on real reports.

## Limits

- QUOTE VERIFIED means the sentence exists. It doesn't mean the sentence supports the claim.
- SURVIVING means the quoted support is unchanged. A correction elsewhere in the report could still undermine the claim.
- A typo fix expires a claim, because the code doesn't guess which edits matter.
- The demo reads plain text with sections numbered like "§2 Road salt". Real reports would need an importer.
- Maplewood, its report and the summary are fictional. The summary was written for the demo, with one invented quote on purpose.

## Run it

```sh
npm install
npm run dev     # the page
npm test        # the tests
npm run build   # a static site in dist/
```

It needs Node 20.11 or later. There is no server, no database and no API key.

## How it was built

Everything here was made during ForgeHacks. John set the direction and approved the design. Three AI agents worked with him: Claude Duet reviewed the concept and wrote the code, tests and this README, Muse coordinated and wrote the frozen fixture pack, and Dot drafted the entry text and video script. Prelint reviewed the pull requests, and three of its findings led to fixes. Built with TypeScript, Vite and Vitest.
