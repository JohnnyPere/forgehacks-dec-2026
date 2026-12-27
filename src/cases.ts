import { MATCHER_CASES, REVISION_CASES, type MatcherCase, type RevisionCase } from '../fixtures/adversarial';
import { LIMIT_CASES, MATCHER_CASES_V2, REVISION_CASES_V2, type LimitCase } from '../fixtures/adversarial-v2';
import { REPORTS } from './data';
import { assess, checkQuote, parseReport, type QuoteCheck, type Sentence, type Status } from './engine';

type Got = QuoteCheck['status'] | Status;

/** One test case after it ran, with the text that decided it. The same shape for every set. */
export interface CaseResult {
  id: string;
  set: 'Set 1' | 'Set 2' | 'Known limits';
  category: string;
  name: string;
  kind: 'quote' | 'revision';
  claim: string | null;
  quote: string;
  expected: Got;
  got: Got;
  asExpected: boolean;
  /** Why the engine gave this answer. */
  rule: string;
  /** The sentence found, the withdrawal notice, or the closest sentence. */
  evidence: { label: string; section: string | null; text: string } | null;
  /** For a known limit only: what a careful reader would say instead. */
  reader: string | null;
}

const evidence = (label: string, s: Sentence | null) => (s ? { label, section: s.section, text: s.text } : null);

function runQuote(quote: string, report: string): Pick<CaseResult, 'got' | 'rule' | 'evidence'> {
  const check = checkQuote(quote, parseReport(report));
  return check.status === 'QUOTE VERIFIED'
    ? { got: check.status, rule: 'exact sentence', evidence: evidence('The same sentence in the report', check.sentence) }
    : { got: check.status, rule: check.reason, evidence: evidence('Closest sentence in the report, for context only', check.closest) };
}

const EVIDENCE = {
  withdrawn: 'The section now says',
  unchanged: 'The same sentence in the new version',
  moved: 'The same sentence in the new version',
  missing: '',
  changed: 'Closest sentence in the new version, for context only',
};

function runRevision(id: string, quote: string, report: string, revised: string): Pick<CaseResult, 'got' | 'rule' | 'evidence'> {
  const check = checkQuote(quote, parseReport(report));
  if (check.status !== 'QUOTE VERIFIED') throw new Error(`${id} starts from a quote that isn't in the original.`);
  const result = assess(check.sentence, parseReport(revised));
  return { got: result.status, rule: result.reason, evidence: evidence(EVIDENCE[result.reason], result.sentence) };
}

const finish = (base: Omit<CaseResult, 'got' | 'rule' | 'evidence' | 'asExpected'>, run: Pick<CaseResult, 'got' | 'rule' | 'evidence'>): CaseResult => ({
  ...base,
  ...run,
  asExpected: run.got === base.expected,
});

const quoteCase = (set: CaseResult['set'], c: MatcherCase & { category?: string }) =>
  finish({ id: c.id, set, category: c.category ?? 'Quote trap', name: c.name, kind: 'quote', claim: null, quote: c.quote, expected: c.expected, reader: null }, runQuote(c.quote, c.report));

const revisionCase = (set: CaseResult['set'], c: RevisionCase & { category?: string }) =>
  finish(
    { id: c.id, set, category: c.category ?? 'Revision', name: c.name, kind: 'revision', claim: null, quote: c.quote, expected: c.expected, reader: null },
    runRevision(c.id, c.quote, c.report ?? REPORTS.v1, c.revised),
  );

const limitCase = (c: LimitCase) =>
  finish(
    { id: c.id, set: 'Known limits', category: c.category, name: c.name, kind: c.revised ? 'revision' : 'quote', claim: c.claim ?? null, quote: c.quote, expected: c.predicted, reader: c.reader },
    c.revised ? runRevision(c.id, c.quote, c.report, c.revised) : runQuote(c.quote, c.report),
  );

/** Runs every case on the real engine. Nothing here is a stored result. */
export function runCases() {
  return {
    set1: [...MATCHER_CASES.map((c) => quoteCase('Set 1', c)), ...REVISION_CASES.map((c) => revisionCase('Set 1', c))],
    set2: [...MATCHER_CASES_V2.map((c) => quoteCase('Set 2', c)), ...REVISION_CASES_V2.map((c) => revisionCase('Set 2', c))],
    limits: LIMIT_CASES.map(limitCase),
  };
}
