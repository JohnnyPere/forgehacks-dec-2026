import { runCases } from './cases';
import type { Extraction, Sentence } from './engine';
import type { ReviewedClaim } from './scoreboard';
import { verdict } from './verdict';

export interface ReportInput {
  /** The version on screen, such as "After the correction". */
  version: string;
  edited: boolean;
  /** False before the correction, when only the quotes are checked. */
  reassessed: boolean;
  items: ReviewedClaim[];
  extraction: Extraction;
  generatedAt: string;
}

const place = (s: Sentence | null) => s && { section: s.section, text: s.text, start: s.start, end: s.end };

const MEANINGS: Record<string, string> = {
  'QUOTE VERIFIED': "This exact sentence is in the report. It doesn't mean the sentence supports the claim, or that the claim is true.",
  'NOT VERIFIED': 'The cited quote is not one whole sentence of the report.',
  SURVIVING: 'The quoted support is unchanged. It does not mean the claim is true.',
  EXPIRED: 'The quoted sentence changed. Review the claim. It does not mean the claim is false.',
  'CANNOT ASSESS': "The section was withdrawn or is gone. The support is missing, and nothing contradicts the claim.",
  'NOT REASSESSED': 'Its quote was never verified, so there is no support to follow.',
};

/** The verdicts on screen as plain data. Both downloads are written from this. */
export function buildReport({ version, edited, reassessed, items, extraction, generatedAt }: ReportInput) {
  const cases = runCases();
  const claims = items.map((item, i) => {
    const v = verdict(item, reassessed);
    return {
      number: i + 1,
      claim: item.claim,
      citedQuote: item.quote,
      quoteCheck: item.check.status,
      status: v.status,
      reason: v.reason,
      originalSentence: item.check.status === 'QUOTE VERIFIED' ? place(item.check.sentence) : null,
      // An expired or rejected claim gets the closest sentence, for context only.
      sentenceShown: item.assessment ? place(item.assessment.sentence) : null,
    };
  });
  const used = [...new Set(claims.flatMap((c) => [c.quoteCheck as string, c.status]))];
  const passed = [...cases.set1, ...cases.set2].filter((c) => c.asExpected).length;
  return {
    tool: 'GroundCheck',
    generatedAt,
    example: 'Maplewood Winter Services Update. The report and the summary are fictional.',
    reportVersion: version,
    editedOnThePage: edited,
    extraction: {
      kind: 'recorded run, replayed',
      provider: 'Adaption',
      model: extraction.model,
      requestedAt: extraction.requestedAt,
      note: 'The model only copied the claims and quotes out of the summary. Code decided every status.',
    },
    claims,
    meanings: Object.fromEntries(used.map((s) => [s, MEANINGS[s]])),
    testCases: {
      asExpected: passed,
      scored: cases.set1.length + cases.set2.length,
      knownLimits: cases.limits.length,
      note: 'Fictional cases. These counts are not a measure of accuracy on real reports.',
    },
  };
}
export type VerdictReport = ReturnType<typeof buildReport>;

const cell = (text: string) => text.replace(/\s+/g, ' ').replace(/[\\|<>*_`[\]]/g, '\\$&');

export function toMarkdown(report: VerdictReport): string {
  const { extraction, testCases } = report;
  return [
    '# GroundCheck verdicts',
    '',
    `${report.example} Report version: ${report.reportVersion}${report.editedOnThePage ? ', edited on the page' : ''}. Made ${report.generatedAt}.`,
    '',
    '| Claim | Status | Why |',
    '|---|---|---|',
    ...report.claims.map((c) => `| ${c.number}. ${cell(c.claim)} | **${c.status}** | ${cell(c.reason)} |`),
    '',
    '## Evidence',
    ...report.claims.flatMap((c) => [
      '',
      `**Claim ${c.number}**`,
      '',
      `- Quote the summary cites: ${cell(c.citedQuote)}`,
      `- Quote check: ${c.quoteCheck}`,
      ...(c.sentenceShown ? [`- ${c.status === 'EXPIRED' ? 'Closest sentence now, for context only' : 'Report now says'}: ${cell(c.sentenceShown.text)}`] : []),
    ]),
    '',
    '## What the statuses mean',
    '',
    ...Object.entries(report.meanings).map(([status, meaning]) => `- **${status}:** ${meaning}`),
    '',
    '## Where this came from',
    '',
    `- Recorded run, replayed: ${extraction.provider}'s ${extraction.model}, ${extraction.requestedAt}. ${extraction.note}`,
    `- Test cases: ${testCases.asExpected} of ${testCases.scored} as expected, plus ${testCases.knownLimits} known limits. ${testCases.note}`,
    '',
  ].join('\n');
}
