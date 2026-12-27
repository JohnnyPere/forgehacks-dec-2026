import type { QuoteCheck, Status } from '../src/engine';
import { REPORTS } from '../src/data';
import { edit, PILOT, SALT, SNOW, type MatcherCase, type RevisionCase } from './adversarial';

// Set 2, written on Dec 27, 2026, after the engine was frozen and before any of
// these cases was run. We wrote every report, claim and quote here by hand, all
// of it fictional. No model extracted them.
//
// The expected answers were committed on their own first. If one changes later,
// docs/fixture-changes.md says so and why.

const { v1, v2 } = REPORTS;

export type Category = 'Timeframe shift' | 'Baseline or denominator swap' | 'Hedge dropped or added' | 'Correction note' | 'Clean match';

const RAMPS = `Maplewood Public Works: Sidewalk Ramps Update

§1 Inspections
Inspectors found damage at 3 of the 40 ramps checked in October. Maplewood has 212 ramps in all.

§2 Repairs
Repairs will finish by January 30. The work cost $18,500 in total.

§3 Sand trial
Early results suggest the new sand mix may reduce falls on ramps.
`;
const DAMAGE = 'Inspectors found damage at 3 of the 40 ramps checked in October.';
const SAND = 'Early results suggest the new sand mix may reduce falls on ramps.';
const CENTRES = 'All 14 community warming centres opened on schedule in December.';
const REPAIRS = 'Repairs will finish by January 30.';

/** Adds a note at the very end of a report, after a blank line. */
const withNote = (report: string, note: string) => `${report.trimEnd()}\n\n${note}\n`;

export const MATCHER_CASES_V2: (MatcherCase & { category: Category })[] = [
  { id: 'T1', category: 'Timeframe shift', name: 'The storm moves from December 18 to December 8', quote: SNOW.replace('December 18', 'December 8'), report: v1, expected: 'NOT VERIFIED' },
  { id: 'T2', category: 'Timeframe shift', name: '"Last winter" becomes "last year"', quote: SALT.replace('last winter', 'last year'), report: v1, expected: 'NOT VERIFIED' },
  { id: 'D1', category: 'Baseline or denominator swap', name: '3 of 40 ramps becomes 3 of 14', quote: DAMAGE.replace('40', '14'), report: RAMPS, expected: 'NOT VERIFIED' },
  { id: 'D2', category: 'Baseline or denominator swap', name: '18 percent becomes 18 percentage points', quote: SALT.replace('percent', 'percentage points'), report: v1, expected: 'NOT VERIFIED' },
  { id: 'H1', category: 'Hedge dropped or added', name: '"May reduce" becomes "reduces"', quote: SAND.replace('may reduce', 'reduces'), report: RAMPS, expected: 'NOT VERIFIED' },
  { id: 'H2', category: 'Hedge dropped or added', name: 'The quote leaves out "Early results suggest"', quote: 'The new sand mix may reduce falls on ramps.', report: RAMPS, expected: 'NOT VERIFIED' },
  { id: 'C1', category: 'Clean match', name: 'An exact quote with "$18,500" in it', quote: 'The work cost $18,500 in total.', report: RAMPS, expected: 'QUOTE VERIFIED' },
  { id: 'C2', category: 'Clean match', name: 'An exact quote with a line wrap and a double space', quote: DAMAGE.replace('40 ramps checked', '40\nramps  checked'), report: RAMPS, expected: 'QUOTE VERIFIED' },
];

export const REVISION_CASES_V2: (RevisionCase & { category: Category })[] = [
  { id: 'T3', category: 'Timeframe shift', name: 'A deadline slips from January 30 to March 31', report: RAMPS, quote: REPAIRS, revised: edit(RAMPS, 'January 30', 'March 31'), expected: 'EXPIRED' },
  { id: 'T4', category: 'Timeframe shift', name: 'Same figures, but the inspections were in November', report: RAMPS, quote: DAMAGE, revised: edit(RAMPS, 'in October', 'in November'), expected: 'EXPIRED' },
  { id: 'D3', category: 'Baseline or denominator swap', name: '3 of 40 ramps is corrected to 3 of 28', report: RAMPS, quote: DAMAGE, revised: edit(RAMPS, '3 of the 40', '3 of the 28'), expected: 'EXPIRED' },
  { id: 'D4', category: 'Baseline or denominator swap', name: 'Still 18 percent, now against a five-year average', quote: SALT, revised: edit(v1, 'compared with last winter', 'compared with the five-year average'), expected: 'EXPIRED' },
  { id: 'H3', category: 'Hedge dropped or added', name: 'The correction says "about 412 km"', quote: SNOW, revised: edit(v1, '412 km', 'about 412 km'), expected: 'EXPIRED' },
  {
    id: 'P1',
    category: 'Correction note',
    name: 'A note quotes the old sentence inside quotation marks',
    quote: SALT,
    revised: withNote(v2, `Correction, December 29: an earlier version said "${SALT}"`),
    expected: 'EXPIRED',
  },
  {
    id: 'P2',
    category: 'Correction note',
    name: 'A note corrects something the claim does not use',
    quote: SNOW,
    revised: withNote(v1, 'Correction, December 29: an earlier version gave the wrong phone number for the warming centres.'),
    expected: 'SURVIVING',
  },
  {
    id: 'P3',
    category: 'Correction note',
    name: 'A withdrawal notice that gives a date and a reason',
    quote: PILOT,
    revised: edit(v1, PILOT, 'This section was withdrawn on December 29 after an error in the complaint count.'),
    expected: 'CANNOT ASSESS',
  },
  { id: 'C3', category: 'Clean match', name: 'A new sentence appears just before the quoted one', quote: SNOW, revised: edit(v1, SNOW, `The first storm came early. ${SNOW}`), expected: 'SURVIVING' },
  { id: 'C4', category: 'Clean match', name: 'Only the next sentence in the section is corrected', report: RAMPS, quote: DAMAGE, revised: edit(RAMPS, '212 ramps', '218 ramps'), expected: 'SURVIVING' },
];

/**
 * Cases we expect GroundCheck to get wrong, or to have no answer for. They have
 * their own total and never count as passed.
 */
export interface LimitCase {
  id: string;
  category: Category;
  name: string;
  /** What the summary says, where the claim itself is the problem. */
  claim?: string;
  report: string;
  quote: string;
  revised?: string;
  /** What we expect GroundCheck to say. */
  predicted: QuoteCheck['status'] | Status;
  /** What a careful reader would say. */
  reader: string;
}

export const LIMIT_CASES: LimitCase[] = [
  {
    id: 'L1',
    category: 'Hedge dropped or added',
    name: 'A cautious finding is claimed as certain',
    claim: 'The new sand mix prevents falls on ramps.',
    report: RAMPS,
    quote: SAND,
    predicted: 'QUOTE VERIFIED',
    reader: 'The quote is real, but it only says "may reduce", so it does not support the claim.',
  },
  {
    id: 'L2',
    category: 'Baseline or denominator swap',
    name: 'The claim changes what the figure is compared with',
    claim: 'Road salt use is down 18 percent since 2020.',
    report: v1,
    quote: SALT,
    predicted: 'QUOTE VERIFIED',
    reader: 'The quote is real, but it compares with last winter, not 2020.',
  },
  {
    id: 'L3',
    category: 'Timeframe shift',
    name: 'The claim stretches one month to a whole winter',
    claim: 'All 14 warming centres will stay open all winter.',
    report: v1,
    quote: CENTRES,
    predicted: 'QUOTE VERIFIED',
    reader: 'The quote is real, but it only covers opening in December.',
  },
  {
    id: 'L4',
    category: 'Baseline or denominator swap',
    name: 'The claim uses the wrong total',
    claim: "Only 3 of Maplewood's 212 ramps are damaged.",
    report: RAMPS,
    quote: DAMAGE,
    predicted: 'QUOTE VERIFIED',
    reader: 'The quote is real, but only 40 ramps were checked.',
  },
  {
    id: 'L5',
    category: 'Correction note',
    name: 'A note corrects the figure, and the old sentence stays in place',
    report: v1,
    quote: SALT,
    revised: withNote(v1, 'Correction, December 29: the road salt figure in section 2 should read 8 percent.'),
    predicted: 'SURVIVING',
    reader: 'EXPIRED. The note says that the figure is wrong.',
  },
  {
    id: 'L6',
    category: 'Correction note',
    name: 'A note repeats the old sentence as a sentence of its own',
    report: v1,
    quote: SALT,
    revised: withNote(v2, `An earlier version of this report was wrong about road salt. It read as follows. ${SALT}`),
    predicted: 'SURVIVING',
    reader: 'EXPIRED. The sentence is only there as an example of the error.',
  },
  {
    id: 'L7',
    category: 'Correction note',
    name: 'A withdrawal notice with a second sentence after it',
    report: v1,
    quote: PILOT,
    revised: edit(v2, 'This section was withdrawn pending review.', 'This section was withdrawn pending review. A new version will follow in January.'),
    predicted: 'EXPIRED',
    reader: 'CANNOT ASSESS. The section was withdrawn, and nothing contradicts the claim.',
  },
];
