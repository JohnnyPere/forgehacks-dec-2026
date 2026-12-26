/**
 * The only transformations allowed before two sentences are compared.
 *
 * NFC, then this explicit table, then whitespace. There is no NFKC, because it
 * turns "10²" into "102". Letter case and punctuation are never changed.
 */
const REPLACEMENTS: ReadonlyArray<readonly [RegExp, string]> = [
  // Invisible characters: zero-width space, non-joiner, joiner, word joiner,
  // byte order mark, soft hyphen.
  [/[\u200B\u200C\u200D\u2060\uFEFF\u00AD]/g, ''],
  // Typographic variants of the same mark.
  [/[\u2018\u2019]/g, "'"],
  [/[\u201C\u201D]/g, '"'],
  [/[\u2010\u2011\u2012\u2013\u2014\u2212]/g, '-'],
  [/\u2026/g, '...'],
];

export function normalize(text: string): string {
  let out = text.normalize('NFC');
  for (const [pattern, replacement] of REPLACEMENTS) out = out.replace(pattern, replacement);
  // \s covers non-breaking and thin spaces as well as line wraps.
  return out.replace(/\s+/g, ' ').trim();
}

/**
 * The form two sentences are compared in. A single final period marks where the
 * sentence ends and isn't content, so a quote cited without it still matches.
 * A question mark, an exclamation mark and an ellipsis are kept.
 */
export function sentenceKey(sentence: string): string {
  const text = normalize(sentence);
  return text.endsWith('.') && !text.endsWith('..') ? text.slice(0, -1) : text;
}

/** Removes one pair of quotation marks that wraps the whole quote, if there is one. */
export function unwrapQuote(quote: string): string {
  const text = normalize(quote);
  const mark = text[0];
  const wrapped = text.length > 2 && mark === '"' && text.endsWith('"') && !text.slice(1, -1).includes('"');
  return wrapped ? text.slice(1, -1).trim() : text;
}
