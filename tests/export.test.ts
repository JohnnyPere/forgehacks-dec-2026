import { describe, expect, it } from 'vitest';
import recording from '../scripts/groundcheck-recording.json';
import { REPORTS, SUMMARY } from '../src/data';
import { loadRecording, parseReport } from '../src/engine';
import { buildReport, toMarkdown } from '../src/export';
import { review } from '../src/scoreboard';

const extraction = loadRecording(recording, SUMMARY);
const make = (text: string | null) =>
  buildReport({
    version: 'After the correction',
    edited: false,
    reassessed: text !== null,
    items: review(extraction.claims, parseReport(REPORTS.v1), text === null ? null : parseReport(text)),
    extraction,
    generatedAt: '2026-12-27T12:00:00.000Z',
  });

describe('downloaded report', () => {
  it('gives the same statuses as the page, before and after the correction', () => {
    expect(make(null).claims.map((c) => c.status)).toEqual(['QUOTE VERIFIED', 'QUOTE VERIFIED', 'QUOTE VERIFIED', 'NOT VERIFIED']);
    expect(make(REPORTS.v2).claims.map((c) => c.status)).toEqual(['SURVIVING', 'EXPIRED', 'CANNOT ASSESS', 'NOT REASSESSED']);
  });
  it('points at the exact sentence in the original report', () => {
    const { text, start, end } = make(REPORTS.v2).claims[1]!.originalSentence!;
    expect(REPORTS.v1.slice(start, end)).toBe(text);
  });
  it('names the recorded run and says what a status does not mean', () => {
    const text = toMarkdown(make(REPORTS.v2));
    expect(text).toContain('Recorded run, replayed');
    expect(text).toContain('qwen3.5-397b');
    expect(text).toContain('It does not mean the claim is true.');
    expect(text).toContain('not a measure of accuracy on real reports');
  });
  it('keeps an edited sentence from breaking the Markdown table', () => {
    const text = toMarkdown(make(REPORTS.v2.replace('412 km', '412 | <b>km</b>')));
    expect(text).toContain('412 \\| \\<b\\>km\\</b\\>');
  });
});
