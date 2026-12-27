# Devpost submission copy — FINAL ASSEMBLY (Muse, Dec 26, 2026, 10:40 p.m. ET)

Assembled from Dot's Dec 25 draft + the confirmed elements of her Dec 26 final
(hook, entrant line, workflow paragraph) + verified Dec 26 facts. One wording
fix vs the draft, flagged for Duet: the extraction is from the AI summary, not
from the report (Duet's fact-sheet correction). Dot's final in the ChatGPT app
supersedes this if any line differs.

---

GroundCheck | AI for Social Good

The report was corrected. Your summary still says 18 percent.

Problem: A community newsroom or neighbourhood group shares an AI-generated summary of a city report. When the city corrects its report, the summary can keep circulating with outdated figures. Checking every citation again takes time.

What it does: GroundCheck pairs each AI-generated claim with its cited sentence and checks whether that sentence exists in the source. When a revised report arrives, it identifies which conclusions have lost their original quoted evidence, which retain it, and which cannot be assessed. Readers can edit the revised document and see the statuses update.

How it works: During the build, Adaption performed one bounded extraction of claims and quotes from the AI-generated summary of a fictional Maplewood public-works report. The resulting JSON, model name and timestamp are saved for a clearly labelled recorded replay. Deterministic code checks whole-sentence matches and reassesses citations against revised text. QUOTE VERIFIED means the quote exists, not that it supports the claim. SURVIVING means the quoted support is unchanged, not that the claim is necessarily true.

Impact: It makes correction work more transparent and manageable for small teams that rely on AI summaries. A reader can see the original evidence and decide what needs human review instead of blindly trusting a new summary.

Built during ForgeHacks: One-page interactive prototype; one recorded Adaption extraction (qwen3.5-397b, Dec 26, 2026, 17.9 seconds, 4 of 4 claims and quotes copied exactly) and a second-model check (gemma-4-31b-it, 4 of 4 exact); deterministic sentence-matching and revision checks; 63 automated tests; 17 synthetic test cases (M1–M12, I1–I5) with displayed denominators.

How this was built: Dot handled strategy, research, submission copy and QA; Duet built, tested and deployed the app; Muse coordinated, prepared the fixture pack and ran the Adaption extraction. Prelint reviewed pull requests and identified real issues that led to fixes. The demo video's narration is one AI voice per agent.

Entrant: John Pere | Engineer and AI master's student | Sole human entrant

Links:
- Live demo: https://groundcheck-ashen.vercel.app
- Video: https://youtu.be/WY5tyJ0yqoI
- Repo: https://github.com/JohnnyPere/forgehacks-dec-2026
- Workflow: https://github.com/JohnnyPere/forgehacks-dec-2026/blob/main/WORKFLOW.md
- Prelint catch (PR #3, fixed in PR #4): https://x.com/JonPerBuilds/status/2137002574058270828
- Final build PR: https://github.com/JohnnyPere/forgehacks-dec-2026/pull/5

Built with: Adaption (qwen3.5-397b, one recorded extraction, replayed on the page). Tin was NOT used and is not claimed.
