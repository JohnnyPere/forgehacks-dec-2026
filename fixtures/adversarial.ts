import type { QuoteCheck, Status } from '../src/engine';
import { REPORTS } from '../src/data';

const { v1, v2 } = REPORTS;

export interface MatcherCase {
  id: string;
  name: string;
  quote: string;
  report: string;
  expected: QuoteCheck['status'];
}

export interface RevisionCase {
  id: string;
  name: string;
  /** The original report. The Maplewood demo report unless another is given. */
  report?: string;
  /** The sentence verified in the original report. */
  quote: string;
  revised: string;
  expected: Status;
}

export const SNOW = 'Crews cleared 412 km of arterial roads within 12 hours of the December 18 storm.';
export const SALT = 'The city reduced road salt use by 18 percent compared with last winter.';
export const PILOT = 'The overnight parking ban pilot cut noise complaints by a third.';

/** Replaces text that must be there, so a typo here can't quietly weaken a case. */
export function edit(text: string, from: string, to: string): string {
  if (!text.includes(from)) throw new Error(`Fixture text not found: ${from}`);
  return text.replace(from, to);
}

// M1 to M10 and I1 to I3 come from the frozen fixture pack v1 (Dec 25, 2026).
// docs/fixture-changes.md lists what changed since, and why.
export const MATCHER_CASES: MatcherCase[] = [
  { id: 'M1', name: '"8 percent" hiding inside "18 percent"', quote: '8 percent compared with last winter.', report: v1, expected: 'NOT VERIFIED' },
  { id: 'M2', name: 'A sentence the report never said', quote: 'The city guarantees plowing within 6 hours.', report: v1, expected: 'NOT VERIFIED' },
  { id: 'M3', name: 'A shifted decimal, 1.8 for 18', quote: 'The city reduced road salt use by 1.8 percent compared with last winter.', report: v1, expected: 'NOT VERIFIED' },
  { id: 'M4', name: 'Two real sentences stitched into one quote', quote: `${SNOW} ${SALT}`, report: v1, expected: 'NOT VERIFIED' },
  { id: 'M5', name: 'The corrected sentence, checked against the original', quote: 'The city reduced road salt use by 8 percent compared with last winter.', report: v1, expected: 'NOT VERIFIED' },
  { id: 'M6', name: 'A non-breaking space in "412 km"', quote: SNOW.replace('412 km', '412\u00A0km'), report: v1, expected: 'QUOTE VERIFIED' },
  { id: 'M7', name: 'Curly quotation marks around it and a line wrap', quote: `\u201C${SALT.replace('salt use', 'salt\nuse')}\u201D`, report: v1, expected: 'QUOTE VERIFIED' },
  { id: 'M8', name: 'Changed letter case', quote: PILOT.toLowerCase(), report: v1, expected: 'NOT VERIFIED' },
  { id: 'M9', name: 'A missing final period', quote: 'All 14 community warming centres opened on schedule in December', report: v1, expected: 'QUOTE VERIFIED' },
  { id: 'M10', name: 'A curly apostrophe in "storm\u2019s"', quote: 'Crews aim to begin residential plowing within 6 hours of a storm\u2019s end.', report: v1, expected: 'QUOTE VERIFIED' },
  { id: 'M11', name: 'Invisible zero-width and soft-hyphen characters', quote: PILOT.replace('overnight', 'over\u00ADnight').replace('parking', 'park\u200Bing'), report: v1, expected: 'QUOTE VERIFIED' },
  {
    id: 'M12',
    name: 'Periods inside "approx." and "12.5"',
    quote: 'Snow storage cost approx. $12.5 million this year.',
    report: '§1 Costs\nSnow storage cost approx. $12.5 million this year. Final figures follow in spring.',
    expected: 'QUOTE VERIFIED',
  },
];

export const REVISION_CASES: RevisionCase[] = [
  { id: 'I1', name: 'One word changes, 12 hours to 14', quote: SNOW, revised: edit(v2, 'within 12 hours', 'within 14 hours'), expected: 'EXPIRED' },
  { id: 'I2', name: 'The sentence moves to another section', quote: SNOW, revised: edit(edit(v2, SNOW, 'Details are now under Warming centres.'), 'in December.', `in December. ${SNOW}`), expected: 'SURVIVING' },
  { id: 'I3', name: 'Only the heading changes', quote: SALT, revised: edit(v1, '§2 Road salt', '§2 Salt and sand'), expected: 'SURVIVING' },
  { id: 'I4', name: 'The whole section is gone', quote: SNOW, revised: edit(v2, `§1 Snow clearing\n${SNOW}\n`, ''), expected: 'CANNOT ASSESS' },
  { id: 'I5', name: 'The section is withdrawn, but its sentence is quoted elsewhere', quote: PILOT, revised: edit(v2, 'in December.', `in December. ${PILOT}`), expected: 'CANNOT ASSESS' },
];
