import { MATCHER_CASES, REVISION_CASES } from '../fixtures/adversarial';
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
  const check = checkQuote(c.quote, parseReport(REPORTS.v1));
  if (check.status !== 'QUOTE VERIFIED') throw new Error(`${c.id} starts from a quote that isn't in the original.`);
  return assess(check.sentence, parseReport(c.revised)).status;
}

/** Runs everything now, on the real engine. Nothing here is a stored result. */
export function scoreboard(claims: Claim[]): { demo: Score[]; adversarial: Score[] } {
  const original = parseReport(REPORTS.v1);
  const corrected = review(claims, original, parseReport(REPORTS.v2));
  const cosmetic = review(claims, original, parseReport(REPORTS.cosmetic));
  const reassessed = corrected.filter((c) => c.assessment);
  const withStatus = (status: Status) => reassessed.filter((c) => c.assessment!.status === status).length;

  const mustReject = MATCHER_CASES.filter((c) => c.expected === 'NOT VERIFIED');
  const mustAccept = MATCHER_CASES.filter((c) => c.expected === 'QUOTE VERIFIED');
  const wrong = (cases: typeof MATCHER_CASES) => cases.filter((c) => runMatcherCase(c) !== c.expected).length;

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
    adversarial: [
      { label: 'Bad quotes wrongly accepted', count: wrong(mustReject), of: mustReject.length, target: 0 },
      { label: 'Good quotes wrongly rejected', count: wrong(mustAccept), of: mustAccept.length, target: 0 },
      { label: 'Revisions wrongly judged', count: REVISION_CASES.filter((c) => runRevisionCase(c) !== c.expected).length, of: REVISION_CASES.length, target: 0 },
    ],
  };
}
