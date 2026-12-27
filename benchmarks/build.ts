import { runCases, type CaseResult } from '../src/cases';

/** Builds both files in this folder from a run on the real engine. `npm test` fails if they fall out of step. */
export function buildBenchmark() {
  const { set1, set2, limits } = runCases();
  const totals = (cases: CaseResult[]) => ({ cases: cases.length, asExpected: cases.filter((c) => c.asExpected).length });
  const json = {
    name: 'GroundCheck adversarial cases',
    about: [
      'Every report, claim and quote is fictional and written by us. No model extracted them, and no model was called to run them.',
      'The deterministic engine that runs on the page gave every result here.',
      'Set 1: 13 of its 17 cases were frozen on Dec 25, 2026, before any code. docs/fixture-changes.md lists what changed.',
      'Set 2 and the known limits were written on Dec 27, 2026, after the engine, by the agent that wrote the engine. Their expected answers were committed before their first run.',
      'A known limit is a case GroundCheck gets wrong or cannot judge. For these, "expected" is the wrong or incomplete answer we predicted, and "reader" is what a careful reader would say. They never count as passed.',
      'These counts show that the code follows its rules. They are not a measure of accuracy on real reports.',
    ],
    totals: { 'Set 1': totals(set1), 'Set 2': totals(set2), scored: totals([...set1, ...set2]), knownLimits: { cases: limits.length, missedAsPredicted: limits.filter((c) => c.asExpected).length } },
    cases: [...set1, ...set2, ...limits],
  };

  const cell = (text: string) => text.replace(/\s+/g, ' ').replaceAll('|', '\\|');
  const table = (cases: CaseResult[]) => ['| Case | What it tries | Expected | Got |', '|---|---|---|---|', ...cases.map((c) => `| ${c.id} | ${cell(c.name)} | ${c.expected} | ${c.asExpected ? c.got : `**${c.got}**`} |`)];
  const t = json.totals;
  const markdown = [
    '# Adversarial cases and results',
    '',
    'The full data, with every quote and the sentence that decided each result, is in [adversarial_eval.json](adversarial_eval.json).',
    '',
    '| Set | Result |',
    '|---|---|',
    `| Set 1, from the first version | ${t['Set 1'].asExpected} of ${t['Set 1'].cases} as expected |`,
    `| Set 2, added Dec 27 | ${t['Set 2'].asExpected} of ${t['Set 2'].cases} as expected |`,
    `| Known limits, counted apart | ${t.knownLimits.missedAsPredicted} of ${t.knownLimits.cases} missed, as predicted |`,
    '',
    ...json.about.map((line) => `- ${line}`),
    '',
    '## Known limits',
    '',
    "GroundCheck gets these wrong, or can't see the problem.",
    '',
    '| Case | The problem | GroundCheck says | A careful reader would say |',
    '|---|---|---|---|',
    ...limits.map((c) => `| ${c.id} | ${cell(c.claim ? `${c.name}: "${c.claim}"` : c.name)} | ${c.got} | ${cell(c.reader!)} |`),
    '',
    '## Set 2',
    '',
    ...table(set2),
    '',
    '## Set 1',
    '',
    ...table(set1),
    '',
  ].join('\n');
  return { json: `${JSON.stringify(json, null, 2)}\n`, markdown };
}
