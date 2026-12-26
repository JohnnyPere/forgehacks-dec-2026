import { describe, expect, it } from 'vitest';
import { MATCHER_CASES, REVISION_CASES } from '../fixtures/adversarial';
import { REPORTS, SUMMARY } from '../src/data';
import { assess, checkQuote, normalize, parseReport, readSummary, sentenceKey } from '../src/engine';
import { review, runMatcherCase, runRevisionCase, scoreboard } from '../src/scoreboard';

const v1 = parseReport(REPORTS.v1);
const claims = readSummary(SUMMARY);
const statuses = (text: string) => review(claims, v1, parseReport(text)).map((c) => c.assessment?.status ?? 'NOT REASSESSED');

describe('demo', () => {
  it('verifies three quotes and rejects the fabricated one', () => {
    expect(claims.map((c) => checkQuote(c.quote, v1).status)).toEqual(['QUOTE VERIFIED', 'QUOTE VERIFIED', 'QUOTE VERIFIED', 'NOT VERIFIED']);
  });
  it('shows the real sentence near the fabricated quote, for context', () => {
    expect(checkQuote(claims[3]!.quote, v1)).toMatchObject({ reason: 'not-found', closest: { section: '4' } });
  });
  it('reassesses each claim after the correction', () => {
    expect(statuses(REPORTS.v2)).toEqual(['SURVIVING', 'EXPIRED', 'CANNOT ASSESS', 'NOT REASSESSED']);
  });
  it('changes nothing after a cosmetic edit', () => {
    expect(REPORTS.cosmetic).not.toBe(REPORTS.v2);
    expect(statuses(REPORTS.cosmetic)).toEqual(statuses(REPORTS.v2));
  });
  it('gives the same answer when run again, and recovers when an edit is undone', () => {
    const broken = REPORTS.v2.replace('412 km', '413 km');
    expect(statuses(broken)[0]).toBe('EXPIRED');
    expect(statuses(REPORTS.v2)[0]).toBe('SURVIVING');
    expect(statuses(REPORTS.v1)).toEqual(['SURVIVING', 'SURVIVING', 'SURVIVING', 'NOT REASSESSED']);
  });
  it('meets every target on the scoreboard', () => {
    const board = scoreboard(claims);
    for (const s of [...board.demo, ...board.adversarial]) expect(s, s.label).toMatchObject({ count: s.target });
    expect(board.demo.map((s) => s.of)).toEqual([4, 4, 3, 3, 3, 3]);
    expect(board.adversarial.map((s) => s.of)).toEqual([6, 6, 5]);
  });
});

describe('adversarial quotes', () => {
  it.each(MATCHER_CASES.map((c) => [c.id, c.name, c] as const))('%s %s', (_id, _name, c) => {
    expect(runMatcherCase(c)).toBe(c.expected);
  });
  it('uses traps that really fool a naive checker', () => {
    // Lower-cases, strips punctuation and looks for a substring.
    const loose = (s: string) => normalize(s).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '');
    const source = loose(v1.sentences.map((s) => s.text).join(' '));
    const fooled = MATCHER_CASES.filter((c) => c.expected === 'NOT VERIFIED' && source.includes(loose(c.quote)));
    expect(fooled.map((c) => c.id)).toEqual(['M1', 'M3', 'M4', 'M8']);
  });
});

describe('adversarial revisions', () => {
  it.each(REVISION_CASES.map((c) => [c.id, c.name, c] as const))('%s %s', (_id, _name, c) => {
    expect(runRevisionCase(c)).toBe(c.expected);
  });
});

describe('matching rules', () => {
  it('keeps superscripts, punctuation and letter case', () => {
    expect(normalize('10² km')).toBe('10² km');
    expect(normalize('1.8, US')).toBe('1.8, US');
  });
  it('treats composed and decomposed accents as the same', () => {
    expect(normalize('Montre\u0301al')).toBe('Montr\u00E9al');
  });
  it('ignores one final period and no other ending', () => {
    expect(sentenceKey('Costs fell.')).toBe(sentenceKey('Costs fell'));
    expect(sentenceKey('Costs fell?')).not.toBe(sentenceKey('Costs fell'));
    expect(sentenceKey('Costs fell...')).not.toBe(sentenceKey('Costs fell'));
  });
  it('rejects empty quotes', () => {
    for (const quote of ['', ' ', '.', '\u200B', '\u201C\u201D']) expect(checkQuote(quote, v1).status, JSON.stringify(quote)).toBe('NOT VERIFIED');
  });
  it('rejects a quote that drops a hedge', () => {
    expect(checkQuote("Crews begin residential plowing within 6 hours of a storm's end.", v1).status).toBe('NOT VERIFIED');
  });
  it('never verifies a heading', () => {
    expect(checkQuote('Road salt', v1).status).toBe('NOT VERIFIED');
  });
});

describe('reading reports', () => {
  it('computes positions that point at the exact source text', () => {
    for (const text of Object.values(REPORTS)) {
      for (const s of parseReport(text).sentences) expect(text.slice(s.start, s.end)).toBe(s.text);
    }
  });
  it('gives the same result with Windows line endings and wrapped lines', () => {
    const windows = REPORTS.v2.replace('road salt use', 'road salt\nuse').replace(/\n/g, '\r\n');
    expect(statuses(windows)).toEqual(statuses(REPORTS.v2));
    for (const s of parseReport(windows).sentences) expect(windows.slice(s.start, s.end)).toBe(s.text);
  });
  it('does not treat a mention of withdrawal as a withdrawn section', () => {
    const text = '§5 Pilot programs\nThis section was withdrawn pending review. It is now restored.';
    expect(parseReport(text).sections[0]!.withdrawn).toBe(false);
  });
  it.each(['Withdrawn.', 'This section has been retracted.', 'Removed pending review', 'This section was withdrawn on December 20.'])('treats "%s" as a withdrawn section', (notice) => {
    expect(parseReport(`§5 Pilot programs\n${notice}`).sections[0]!.withdrawn).toBe(true);
  });
  it.each(['Removed snow filled 40 trucks. Crews worked nights.', 'Removed snow filled 40 trucks.', 'Deleted routes return in spring.', 'The pilot was withdrawn.'])('keeps "%s" as ordinary text', (body) => {
    expect(parseReport(`§5 Pilot programs\n${body}`).sections[0]!.withdrawn).toBe(false);
  });
  it('handles an empty report', () => {
    expect(statuses('')).toEqual(['CANNOT ASSESS', 'CANNOT ASSESS', 'CANNOT ASSESS', 'NOT REASSESSED']);
  });
  it('prefers the original section when a sentence appears twice', () => {
    const support = checkQuote(claims[0]!.quote, v1);
    if (support.status !== 'QUOTE VERIFIED') throw new Error('unreachable');
    const twice = REPORTS.v2.replace('This update covers', `${claims[0]!.quote} This update covers`);
    expect(assess(support.sentence, parseReport(twice)).reason).toBe('unchanged');
  });
});
