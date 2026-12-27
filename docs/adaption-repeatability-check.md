# Adaption repeatability check — second model, Dec 26, 2026

Run by Muse through the project's Adaption connection, at John's direction, as sponsor-use evidence. The shipped demo is unchanged; this is a supplementary check, not a new demo recording.

## What was run

The exact extraction from `scripts/groundcheck-extract.mjs` — same instructions, same summary, same strict JSON schema, same exact-copy validation — with a different model: **gemma-4-31b-it** (Google family) instead of the demo's qwen3.5-397b.

## Result

- **4 of 4 claims and quotes copied exactly.** The exact-copy check passed.
- Time: **2.2 seconds** (Dec 26, 2026, 8:20 p.m. ET), vs 17.9 seconds for the recorded qwen3.5-397b run.
- Raw recording: `scripts/groundcheck-recording-model2.json` in this repo (the demo's own recording remains `scripts/groundcheck-recording.json`).

## What it shows

The extraction is not a one-model fluke: a second model family, given the same constrained task, produced a byte-exact extraction, including copying the invented quote verbatim rather than repairing it. The exact-copy check remains the safeguard either way; this run is evidence the method repeats, not a promise about any future run.
