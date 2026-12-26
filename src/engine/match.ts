import { normalize, sentenceKey, unwrapQuote } from './normalize';
import type { Report, Sentence } from './report';

export type RejectReason = 'empty' | 'fragment' | 'several-sentences' | 'letter-case' | 'not-found';

export type QuoteCheck =
  | { status: 'QUOTE VERIFIED'; sentence: Sentence }
  | { status: 'NOT VERIFIED'; reason: RejectReason; closest: Sentence | null };

/** Finds a whole sentence anywhere in the report, looking in the preferred section first. */
export function findSentence(sentence: string, report: Report, section?: string | null): Sentence | null {
  const key = sentenceKey(sentence);
  if (!key) return null;
  const found = report.sentences.filter((s) => sentenceKey(s.text) === key);
  return found.find((s) => s.section === section) ?? found[0] ?? null;
}

/**
 * Checks that a quote is one whole sentence of the report.
 * It proves the sentence exists. It says nothing about whether it supports a claim.
 */
export function checkQuote(quote: string, report: Report): QuoteCheck {
  const sentence = findSentence(quote, report) ?? findSentence(unwrapQuote(quote), report);
  if (sentence) return { status: 'QUOTE VERIFIED', sentence };
  return { status: 'NOT VERIFIED', reason: explain(quote, report), closest: closestSentence(quote, report) };
}

/** Says why a quote failed. The decision is already made, and this never changes it. */
function explain(quote: string, report: Report): RejectReason {
  const text = sentenceKey(unwrapQuote(quote));
  if (!text) return 'empty';
  const keys = report.sentences.map((s) => sentenceKey(s.text));
  if (keys.some((key) => key.toLowerCase() === text.toLowerCase())) return 'letter-case';
  if (keys.some((key) => key.includes(text))) return 'fragment';
  if (keys.filter((key) => text.includes(key)).length > 1) return 'several-sentences';
  return 'not-found';
}

/** The sentence sharing the most words. For context on screen only, never for a status. */
export function closestSentence(text: string, report: Report): Sentence | null {
  const words = (s: string) => new Set(normalize(s).toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
  const target = words(text);
  let best: Sentence | null = null;
  let bestScore = 0.2;
  for (const sentence of report.sentences) {
    const other = words(sentence.text);
    const shared = [...target].filter((word) => other.has(word)).length;
    const score = shared / (target.size + other.size - shared || 1);
    if (score > bestScore) [best, bestScore] = [sentence, score];
  }
  return best;
}
