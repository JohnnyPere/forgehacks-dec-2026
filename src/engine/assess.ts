import { closestSentence, findSentence } from './match';
import type { Report, Sentence } from './report';

export type Status = 'SURVIVING' | 'EXPIRED' | 'CANNOT ASSESS';
export type AssessReason = 'withdrawn' | 'unchanged' | 'moved' | 'missing' | 'changed';

export interface Assessment {
  status: Status;
  reason: AssessReason;
  /** The unchanged sentence, the withdrawal notice, or for an expired claim the closest sentence, for context only. */
  sentence: Sentence | null;
}

/**
 * Reassesses one claim against a revised report.
 *
 * `support` is always the sentence verified in the original report, never the
 * result of an earlier reassessment, so running this again gives the same answer.
 * The order of the four rules matters.
 */
export function assess(support: Sentence, revised: Report): Assessment {
  const sections = revised.sections.filter((section) => section.id === support.section);

  const withdrawn = sections.find((section) => section.withdrawn);
  if (withdrawn) {
    return { status: 'CANNOT ASSESS', reason: 'withdrawn', sentence: withdrawn.sentences[0] ?? null };
  }
  const same = findSentence(support.text, revised, support.section);
  if (same) {
    return { status: 'SURVIVING', reason: same.section === support.section ? 'unchanged' : 'moved', sentence: same };
  }
  if (support.section !== null && !sections.length) {
    return { status: 'CANNOT ASSESS', reason: 'missing', sentence: null };
  }
  return { status: 'EXPIRED', reason: 'changed', sentence: closestSentence(support.text, revised) };
}
