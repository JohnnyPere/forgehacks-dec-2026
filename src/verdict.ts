import type { RejectReason, Sentence } from './engine';
import type { ClaimStatus, ReviewedClaim } from './scoreboard';

export type Tone = 'good' | 'expired' | 'unknown' | 'rejected';

/** What the page and the downloaded report say about one claim. */
export interface Verdict {
  status: ClaimStatus | 'QUOTE VERIFIED' | 'NOT VERIFIED';
  tone: Tone;
  reason: string;
  /** What happened to the evidence, in a few words. */
  change: string;
  /** The words that changed, when the sentence was edited. */
  words: { before: string; after: string } | null;
  context: { label: string; sentence: Sentence } | null;
}

const REJECTED: Record<RejectReason, string> = {
  empty: 'The summary cites no quote for this claim.',
  fragment: 'This is only part of a sentence in the report.',
  'several-sentences': 'This joins several sentences into one quote.',
  'letter-case': 'The letter case differs from the report.',
  'not-found': 'The report has no such sentence. This quote was invented.',
};

/** Before the correction there is nothing to reassess, so only the quote check counts. */
export function verdict(item: ReviewedClaim, reassessed: boolean): Verdict {
  const { check, assessment } = item;
  const none = { words: null, context: null };
  if (check.status === 'NOT VERIFIED') {
    return reassessed
      ? { ...none, status: 'NOT REASSESSED', tone: 'rejected', reason: 'Its quote was never in the report, so there is no support to follow.', change: 'Its quote was never in the report' }
      : {
          ...none,
          status: 'NOT VERIFIED',
          tone: 'rejected',
          reason: REJECTED[check.reason],
          change: 'Its quote is not in the report',
          context: check.closest && { label: `Closest real sentence, §${check.closest.section ?? 'intro'}, for context only`, sentence: check.closest },
        };
  }
  const section = `§${check.sentence.section}`;
  if (!assessment) return { ...none, status: 'QUOTE VERIFIED', tone: 'good', reason: `This exact sentence is in ${section} of the report.`, change: `Its quote is in ${section}` };
  const now = assessment.sentence;
  switch (assessment.reason) {
    case 'unchanged':
      return { ...none, status: 'SURVIVING', tone: 'good', reason: `Support unchanged. The sentence is still in ${section}.`, change: `${section} kept its sentence` };
    case 'moved': {
      const to = now?.section ? `§${now.section}` : 'the introduction';
      return { ...none, status: 'SURVIVING', tone: 'good', reason: `Support unchanged. The sentence moved from ${section} to ${to}.`, change: `Its sentence moved to ${to}` };
    }
    case 'withdrawn':
      return {
        ...none,
        status: 'CANNOT ASSESS',
        tone: 'unknown',
        reason: `The city withdrew ${section}. The support is gone, but nothing contradicts the claim.`,
        change: `${section} was withdrawn`,
        context: now && { label: `${section} now says only`, sentence: now },
      };
    case 'missing':
      return { ...none, status: 'CANNOT ASSESS', tone: 'unknown', reason: `${section} is no longer in the report, so there is nothing to compare.`, change: `${section} is gone` };
    case 'changed':
      return {
        status: 'EXPIRED',
        tone: 'expired',
        reason: `The sentence in ${section} changed. Review this claim before anyone shares it again.`,
        change: `${section} changed`,
        words: now && changedWords(check.sentence.text, now.text),
        context: now && { label: 'Closest sentence now, for context only', sentence: now },
      };
  }
}

/** Compares two sentences word by word, in order. Display only. */
export function diffWords(previous: string, next: string): { word: string; kind: 'same' | 'new' | 'gone' }[] {
  const a = previous.split(/\s+/);
  const b = next.split(/\s+/);
  const common: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      common[i]![j] = a[i] === b[j] ? common[i + 1]![j + 1]! + 1 : Math.max(common[i + 1]![j]!, common[i]![j + 1]!);
    }
  }
  const out: { word: string; kind: 'same' | 'new' | 'gone' }[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      out.push({ word: b[j]!, kind: 'same' });
      i++, j++;
    } else if (i < a.length && (j >= b.length || common[i + 1]![j]! >= common[i]![j + 1]!)) {
      out.push({ word: a[i++]!, kind: 'gone' });
    } else {
      out.push({ word: b[j++]!, kind: 'new' });
    }
  }
  return out;
}

/** The swapped words, when the edit is small enough to show as one swap. */
function changedWords(previous: string, next: string): Verdict['words'] {
  const words = diffWords(previous, next);
  const pick = (kind: string) => words.filter((w) => w.kind === kind).map((w) => w.word);
  const before = pick('gone');
  const after = pick('new');
  return before.length && after.length && before.length <= 3 && after.length <= 3 ? { before: before.join(' '), after: after.join(' ') } : null;
}
