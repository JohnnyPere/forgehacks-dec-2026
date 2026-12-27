import { MATCHER_CASES, REVISION_CASES } from '../fixtures/adversarial';
import { runCases, type CaseResult } from './cases';
import { REPORTS } from './data';
import { assess, checkQuote, parseReport, type Claim, type Report, type Status } from './engine';

export type ClaimStatus = Status | 'NOT REASSESSED';

/** Checks each claim against the original report, then reassesses the verified ones. */
export function review(claims: Claim[], original: Report, revised: Report | null) {
  return claims.map((claim) => {
    const check = checkQuote(claim.quote, original);
    const assessment = revised && check.status === 'QUOTE VERIFIED' ? assess(check.sentence, revised) : null;
    return { ...claim, check, assessment };
  });
}
export type ReviewedClaim = ReturnType<typeof review>[number];

export interface Score {
  label: string;
  count: number;
  of: number;
  /** What the fixture pack expects, declared in advance. */
  target: number;
}

export function runMatcherCase(c: (typeof MATCHER_CASES)[number]) {
  return checkQuote(c.quote, parseReport(c.report)).status;
}

export function runRevisionCase(c: (typeof REVISION_CASES)[number]): Status {
  const check = checkQuote(c.quote, parseReport(c.report ?? REPORTS.v1));
  if (check.status !== 'QUOTE VERIFIED') throw new Error(`${c.id} starts from a quote that isn't in the original.`);
  return assess(check.sentence, parseReport(c.revised)).status;
}

/** Runs everything now, on the real engine. Nothing here is a stored result. */
export function scoreboard(claims: Claim[], cases = runCases()): { demo: Score[]; adversarial: Score[]; set2: Score[]; limits: Score[] } {
  const original = parseReport(REPORTS.v1);
  const corrected = review(claims, original, parseReport(REPORTS.v2));
  const cosmetic = review(claims, original, parseReport(REPORTS.cosmetic));
  const reassessed = corrected.filter((c) => c.assessment);
  const withStatus = (status: Status) => reassessed.filter((c) => c.assessment!.status === status).length;

  return {
    demo: [
      { label: 'Quotes verified', count: corrected.length - corrected.filter((c) => c.check.status === 'NOT VERIFIED').length, of: claims.length, target: 3 },
      { label: 'Fabricated quotes rejected', count: corrected.filter((c) => c.check.status === 'NOT VERIFIED').length, of: claims.length, target: 1 },
      { label: 'Surviving after the correction', count: withStatus('SURVIVING'), of: reassessed.length, target: 1 },
      { label: 'Expired after the correction', count: withStatus('EXPIRED'), of: reassessed.length, target: 1 },
      { label: 'Cannot be assessed', count: withStatus('CANNOT ASSESS'), of: reassessed.length, target: 1 },
      {
        label: 'Conclusions changed by a cosmetic edit',
        count: corrected.filter((c, i) => c.assessment && c.assessment.status !== cosmetic[i]!.assessment?.status).length,
        of: reassessed.length,
        target: 0,
      },
    ],
    adversarial: tallies(cases.set1),
    set2: tallies(cases.set2),
    // A known limit is a miss we predicted. It is counted as a miss.
    limits: [{ label: 'Known limits it missed, as predicted', count: cases.limits.filter((c) => c.asExpected).length, of: cases.limits.length, target: cases.limits.length }],
  };
}

function tallies(cases: CaseResult[]): Score[] {
  const row = (label: string, group: CaseResult[]): Score => ({ label, count: group.filter((c) => !c.asExpected).length, of: group.length, target: 0 });
  return [
    row('Bad quotes wrongly accepted', cases.filter((c) => c.expected === 'NOT VERIFIED')),
    row('Good quotes wrongly rejected', cases.filter((c) => c.expected === 'QUOTE VERIFIED')),
    row('Revisions wrongly judged', cases.filter((c) => c.kind === 'revision')),
  ];
}
