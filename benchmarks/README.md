# Adversarial cases and results

The full data, with every quote and the sentence that decided each result, is in [adversarial_eval.json](adversarial_eval.json).

| Set | Result |
|---|---|
| Set 1, from the first version | 17 of 17 as expected |
| Set 2, added Dec 27 | 18 of 18 as expected |
| Known limits, counted apart | 7 of 7 missed, as predicted |

- Every report, claim and quote is fictional and written by us. No model extracted them, and no model was called to run them.
- The deterministic engine that runs on the page gave every result here.
- Set 1: 13 of its 17 cases were frozen on Dec 25, 2026, before any code. docs/fixture-changes.md lists what changed.
- Set 2 and the known limits were written on Dec 27, 2026, after the engine, by the agent that wrote the engine. Their expected answers were committed before their first run.
- A known limit is a case GroundCheck gets wrong or cannot judge. For these, "expected" is the wrong or incomplete answer we predicted, and "reader" is what a careful reader would say. They never count as passed.
- These counts show that the code follows its rules. They are not a measure of accuracy on real reports.

## Known limits

GroundCheck gets these wrong, or can't see the problem.

| Case | The problem | GroundCheck says | A careful reader would say |
|---|---|---|---|
| L1 | A cautious finding is claimed as certain: "The new sand mix prevents falls on ramps." | QUOTE VERIFIED | The quote is real, but it only says "may reduce", so it does not support the claim. |
| L2 | The claim changes what the figure is compared with: "Road salt use is down 18 percent since 2020." | QUOTE VERIFIED | The quote is real, but it compares with last winter, not 2020. |
| L3 | The claim stretches one month to a whole winter: "All 14 warming centres will stay open all winter." | QUOTE VERIFIED | The quote is real, but it only covers opening in December. |
| L4 | The claim uses the wrong total: "Only 3 of Maplewood's 212 ramps are damaged." | QUOTE VERIFIED | The quote is real, but only 40 ramps were checked. |
| L5 | A note corrects the figure, and the old sentence stays in place | SURVIVING | EXPIRED. The note says that the figure is wrong. |
| L6 | A note repeats the old sentence as a sentence of its own | SURVIVING | EXPIRED. The sentence is only there as an example of the error. |
| L7 | A withdrawal notice with a second sentence after it | EXPIRED | CANNOT ASSESS. The section was withdrawn, and nothing contradicts the claim. |

## Set 2

| Case | What it tries | Expected | Got |
|---|---|---|---|
| T1 | The storm moves from December 18 to December 8 | NOT VERIFIED | NOT VERIFIED |
| T2 | "Last winter" becomes "last year" | NOT VERIFIED | NOT VERIFIED |
| D1 | 3 of 40 ramps becomes 3 of 14 | NOT VERIFIED | NOT VERIFIED |
| D2 | 18 percent becomes 18 percentage points | NOT VERIFIED | NOT VERIFIED |
| H1 | "May reduce" becomes "reduces" | NOT VERIFIED | NOT VERIFIED |
| H2 | The quote leaves out "Early results suggest" | NOT VERIFIED | NOT VERIFIED |
| C1 | An exact quote with "$18,500" in it | QUOTE VERIFIED | QUOTE VERIFIED |
| C2 | An exact quote with a line wrap and a double space | QUOTE VERIFIED | QUOTE VERIFIED |
| T3 | A deadline slips from January 30 to March 31 | EXPIRED | EXPIRED |
| T4 | Same figures, but the inspections were in November | EXPIRED | EXPIRED |
| D3 | 3 of 40 ramps is corrected to 3 of 28 | EXPIRED | EXPIRED |
| D4 | Still 18 percent, now against a five-year average | EXPIRED | EXPIRED |
| H3 | The correction says "about 412 km" | EXPIRED | EXPIRED |
| P1 | A note quotes the old sentence inside quotation marks | EXPIRED | EXPIRED |
| P2 | A note corrects something the claim does not use | SURVIVING | SURVIVING |
| P3 | A withdrawal notice that gives a date and a reason | CANNOT ASSESS | CANNOT ASSESS |
| C3 | A new sentence appears just before the quoted one | SURVIVING | SURVIVING |
| C4 | Only the next sentence in the section is corrected | SURVIVING | SURVIVING |

## Set 1

| Case | What it tries | Expected | Got |
|---|---|---|---|
| M1 | "8 percent" hiding inside "18 percent" | NOT VERIFIED | NOT VERIFIED |
| M2 | A sentence the report never said | NOT VERIFIED | NOT VERIFIED |
| M3 | A shifted decimal, 1.8 for 18 | NOT VERIFIED | NOT VERIFIED |
| M4 | Two real sentences stitched into one quote | NOT VERIFIED | NOT VERIFIED |
| M5 | The corrected sentence, checked against the original | NOT VERIFIED | NOT VERIFIED |
| M6 | A non-breaking space in "412 km" | QUOTE VERIFIED | QUOTE VERIFIED |
| M7 | Curly quotation marks around it and a line wrap | QUOTE VERIFIED | QUOTE VERIFIED |
| M8 | Changed letter case | NOT VERIFIED | NOT VERIFIED |
| M9 | A missing final period | QUOTE VERIFIED | QUOTE VERIFIED |
| M10 | A curly apostrophe in "storm’s" | QUOTE VERIFIED | QUOTE VERIFIED |
| M11 | Invisible zero-width and soft-hyphen characters | QUOTE VERIFIED | QUOTE VERIFIED |
| M12 | Periods inside "approx." and "12.5" | QUOTE VERIFIED | QUOTE VERIFIED |
| I1 | One word changes, 12 hours to 14 | EXPIRED | EXPIRED |
| I2 | The sentence moves to another section | SURVIVING | SURVIVING |
| I3 | Only the heading changes | SURVIVING | SURVIVING |
| I4 | The whole section is gone | CANNOT ASSESS | CANNOT ASSESS |
| I5 | The section is withdrawn, but its sentence is quoted elsewhere | CANNOT ASSESS | CANNOT ASSESS |
