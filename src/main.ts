import './style.css';
import { runCases, type CaseResult } from './cases';
import { REPORTS, SUMMARY } from './data';
import recording from '../scripts/groundcheck-recording.json';
import { loadRecording, parseReport } from './engine';
import { buildReport, toMarkdown } from './export';
import { review, scoreboard, type ReviewedClaim, type Score } from './scoreboard';
import { h, markNewWords } from './ui';
import { verdict, type Verdict } from './verdict';

const extraction = loadRecording(recording, SUMMARY);
const original = parseReport(REPORTS.v1);

type View = 'original' | 'corrected' | 'cosmetic';
const VIEWS: Record<View, { tab: string; title: string; text: string }> = {
  original: { tab: 'Before the correction', title: 'The city report, as first published', text: REPORTS.v1 },
  corrected: { tab: 'After the correction', title: 'The city report, corrected', text: REPORTS.v2 },
  cosmetic: { tab: 'Cosmetic edit', title: 'The corrected report, with a new headline, introduction and heading', text: REPORTS.cosmetic },
};

let view: View = 'original';
let text = VIEWS.original.text;
let shown: string[] = [];
let current: ReviewedClaim[] = [];

const quote = (...children: (Node | string)[]) => h('blockquote', {}, ...children);
const labelled = (label: string, ...children: (Node | string)[]) => h('div', { class: 'evidence' }, h('p', { class: 'label' }, label), quote(...children));
const chip = (status: string, tone: string) => h('strong', { class: `status ${tone}` }, status);

function card(item: ReviewedClaim, index: number): HTMLElement {
  const { status, tone, reason, context } = verdict(item, view !== 'original');
  const changed = shown[index] !== undefined && shown[index] !== status;
  shown[index] = status;
  const verified = item.check.status === 'QUOTE VERIFIED';
  const words = status === 'EXPIRED' && item.check.status === 'QUOTE VERIFIED' && context ? markNewWords(item.check.sentence.text, context.sentence.text) : null;
  const linked = view === 'original' && verified;
  return h(
    'li',
    {
      class: `card ${tone}${changed ? ' changed' : ''}`,
      id: `claim-${index + 1}`,
      tabindex: '-1',
      ...(linked && { mouseenter: () => light(index, true), mouseleave: () => light(index, false) }),
    },
    h('div', { class: 'card-head' }, h('span', { class: 'number' }, String(index + 1)), chip(status, tone)),
    h('p', { class: 'claim' }, item.claim),
    h('p', { class: 'reason' }, reason),
    item.quote === item.claim ? h('p', { class: 'label' }, 'The summary cites this same sentence as its quote.') : labelled('Quote the summary cites', item.quote),
    context && labelled(context.label, ...(words ?? [context.sentence.text])),
    linked && h('button', { class: 'link', type: 'button', click: () => point(index) }, 'Show it in the report'),
  );
}

/** The original report, with each verified sentence marked by claim number. */
function readable(items: ReviewedClaim[]): HTMLElement {
  const marks = items
    .flatMap((item, i) => (item.check.status === 'QUOTE VERIFIED' ? [{ ...item.check.sentence, n: i + 1 }] : []))
    .sort((a, b) => a.start - b.start);
  const out: (Node | string)[] = [];
  let at = 0;
  for (const m of marks) {
    if (m.start < at) continue;
    out.push(REPORTS.v1.slice(at, m.start), h('mark', { id: `support-${m.n}`, tabindex: '-1' }, REPORTS.v1.slice(m.start, m.end), h('sup', {}, `claim ${m.n}`)));
    at = m.end;
  }
  return h('div', { class: 'report-text' }, ...out, REPORTS.v1.slice(at));
}

/** Lights up a claim's sentence in the report while the pointer is on its card. */
function light(index: number, on: boolean) {
  document.getElementById(`support-${index + 1}`)?.classList.toggle('lit', on);
}

function point(index: number) {
  const target = document.getElementById(`support-${index + 1}`);
  document.querySelectorAll('.pointed').forEach((el) => el.classList.remove('pointed'));
  target?.classList.add('pointed');
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

const tally = h('p', { class: 'tally', 'aria-live': 'polite' });
const tabButtons = Object.fromEntries((Object.keys(VIEWS) as View[]).map((v) => [v, h('button', { type: 'button', click: () => select(v) }, VIEWS[v].tab)])) as Record<View, HTMLButtonElement>;
const tabs = h('div', { class: 'tabs', role: 'group', 'aria-label': 'Worked example' }, ...Object.values(tabButtons));
const cards = h('ol', { class: 'cards' });
const limit = h('p', { class: 'limit' });
const before = h('ol', { class: 'bar-row' });
const after = h('div', {});
const changes = h('ol', { class: 'changes' });
const uncertain = h('ul', { class: 'uncertain-list' });
const report = h('section', { class: 'panel report', 'aria-labelledby': 'report-title' });

function select(next: View) {
  view = next;
  text = VIEWS[next].text;
  renderReport();
  render();
  // The button that was pressed may be gone, so keep keyboard users in place.
  tabButtons[next].focus({ preventScroll: true });
}

const segments = (verdicts: Verdict[]) => verdicts.map((v, i) => h('li', { class: v.tone }, h('b', {}, `Claim ${i + 1}`), ` ${v.status}`));
const count = (verdicts: Verdict[], status: string) => verdicts.filter((v) => v.status === status).length;

/** One count with its total, taken from the statuses on screen. */
function badges(verdicts: Verdict[], reassessed: boolean): HTMLElement {
  const followed = verdicts.filter((v) => v.status !== 'NOT REASSESSED').length;
  const badge = (status: string, words: string, of: number, tone: string) => h('span', { class: `badge ${tone}` }, h('b', {}, `${count(verdicts, status)} of ${of}`), ` ${words}`);
  return h(
    'p',
    { class: 'badges' },
    ...(reassessed
      ? [badge('SURVIVING', 'surviving', followed, 'good'), ' ', badge('EXPIRED', 'expired', followed, 'expired'), ' ', badge('CANNOT ASSESS', 'cannot assess', followed, 'unknown')]
      : [badge('QUOTE VERIFIED', 'quotes verified', verdicts.length, 'good'), ' ', badge('NOT VERIFIED', 'not verified', verdicts.length, 'rejected')]),
  );
}

/** The bars and rows under the headline: what each claim was, and what the correction did to it. */
function renderBreakdown(now: Verdict[]) {
  const first = review(extraction.claims, original, null).map((item) => verdict(item, false));
  before.replaceChildren(...segments(first));
  const reassessed = view !== 'original';
  after.replaceChildren(
    reassessed ? h('ol', { class: 'bar-row' }, ...segments(now)) : h('button', { class: 'primary flip', type: 'button', click: () => select('corrected') }, 'Publish the correction'),
  );
  changes.replaceChildren(
    ...now.map((v, i) =>
      h(
        'li',
        {},
        h('button', { type: 'button', class: 'change', click: () => jump(i) }, h('span', { class: 'number' }, String(i + 1)), h('span', { class: 'change-cell' }, h('span', { class: 'change-text' }, v.change, v.words && ': ', v.words && h('span', { class: 'swap' }, h('del', {}, v.words.before), ' → ', h('ins', {}, v.words.after))), h('span', { class: 'change-claim' }, extraction.claims[i]!.claim)), chip(v.status, v.tone)),
      ),
    ),
  );
  document.getElementById('badges')?.replaceChildren(badges(now, reassessed));
}

function jump(index: number) {
  const target = document.getElementById(`claim-${index + 1}`);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

/** Every claim on screen with no answer, and why. */
function renderUncertain(items: ReviewedClaim[], verdicts: Verdict[]) {
  const open = verdicts.flatMap((v, i) => (['CANNOT ASSESS', 'NOT REASSESSED', 'NOT VERIFIED'].includes(v.status) ? [h('li', {}, chip(v.status, v.tone), h('p', { class: 'claim' }, `${i + 1}. ${items[i]!.claim}`), h('p', {}, v.reason))] : []));
  uncertain.replaceChildren(...open);
}

function render() {
  const reassessed = view !== 'original';
  current = review(extraction.claims, original, reassessed ? parseReport(text) : null);
  const verdicts = current.map((item) => verdict(item, reassessed));
  cards.replaceChildren(...current.map(card));
  renderBreakdown(verdicts);
  renderUncertain(current, verdicts);

  tally.textContent = reassessed
    ? `${count(verdicts, 'SURVIVING')} surviving, ${count(verdicts, 'EXPIRED')} expired, ${count(verdicts, 'CANNOT ASSESS')} cannot assess`
    : `${count(verdicts, 'QUOTE VERIFIED')} of ${current.length} quotes verified, ${count(verdicts, 'NOT VERIFIED')} rejected`;
  limit.textContent = reassessed
    ? "SURVIVING means the quoted support is unchanged, not that the claim is true. EXPIRED means review it again, not that it's false."
    : "QUOTE VERIFIED means this exact sentence is in the report. It doesn't mean the sentence supports the claim.";

  for (const [v, button] of Object.entries(tabButtons)) button.setAttribute('aria-pressed', String(v === view));
  const undo = document.getElementById('undo');
  if (undo) undo.hidden = text === VIEWS[view].text;
}

/** Saves what is on screen as a file. It is made in the browser and sent nowhere. */
function download(kind: 'json' | 'md') {
  const edited = text !== VIEWS[view].text;
  const report = buildReport({ version: VIEWS[view].tab, edited, reassessed: view !== 'original', items: current, extraction, generatedAt: new Date().toISOString() });
  const body = kind === 'json' ? `${JSON.stringify(report, null, 2)}\n` : toMarkdown(report);
  const link = h('a', { href: URL.createObjectURL(new Blob([body], { type: kind === 'json' ? 'application/json' : 'text/markdown' })), download: `groundcheck-${VIEWS[view].tab.toLowerCase().replaceAll(' ', '-')}${edited ? '-edited' : ''}.${kind}` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function renderReport() {
  const title = h('h2', { id: 'report-title' }, VIEWS[view].title);
  if (view === 'original') {
    const items = review(extraction.claims, original, null);
    report.replaceChildren(title, readable(items));
    return;
  }
  const box = h('textarea', { id: 'revised', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-describedby': 'revised-help' });
  box.value = text;
  const fit = () => {
    box.style.height = 'auto';
    box.style.height = `${box.scrollHeight + 2}px`;
  };
  box.addEventListener('input', () => {
    text = box.value;
    fit();
    render();
  });
  report.replaceChildren(
    title,
    h('label', { for: 'revised', id: 'revised-help' }, 'You can edit this report. Change any word and the claims update.'),
    box,
    h('button', { class: 'link', id: 'undo', type: 'button', hidden: true, click: () => select(view) }, 'Undo my edits'),
  );
  requestAnimationFrame(fit);
}

const cases = runCases();
const scored = [...cases.set1, ...cases.set2];

function trust(): HTMLElement {
  const when = new Date(extraction.requestedAt);
  const date = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Toronto' }).format(when);
  const fact = (term: string, ...detail: (Node | string)[]) => h('div', {}, h('dt', {}, term), h('dd', {}, ...detail));
  return h(
    'dl',
    { class: 'trust', 'aria-label': 'Where these results come from' },
    fact('Recorded run.', ` Adaption's ${extraction.model} copied these claims and quotes out of the summary on `, h('time', { datetime: extraction.requestedAt }, `${date} ET`), '. This page replays that output and never calls a model.'),
    fact('Test cases.', ` ${scored.filter((c) => c.asExpected).length} of ${scored.length} came out as expected, and ${cases.limits.length} more show known limits.`),
    fact('What the score does not mean.', " The cases are fictional, so it isn't a measure of accuracy on real reports, and it doesn't make a claim true."),
  );
}

function scoreRow(s: Score): HTMLElement {
  const met = s.count === s.target;
  return h('tr', { class: met ? '' : 'missed' }, h('th', { scope: 'row' }, s.label), h('td', {}, h('b', {}, String(s.count)), ` of ${s.of}`), h('td', { class: 'target' }, met ? 'as expected' : `expected ${s.target}`));
}

/** A known limit is a miss, so its row never reads as a pass. */
function limitRow(s: Score): HTMLElement {
  const row = scoreRow(s);
  if (s.count === s.target) row.lastElementChild!.replaceWith(h('td', { class: 'target miss' }, 'all misses'));
  return row;
}

const TONES: Record<string, string> = { 'QUOTE VERIFIED': 'good', SURVIVING: 'good', EXPIRED: 'expired', 'CANNOT ASSESS': 'unknown', 'NOT VERIFIED': 'rejected' };

/** One case: a line to scan, with the text that decided it behind a tap. */
function caseRow(c: CaseResult): HTMLElement {
  const added = c.newText.filter((text) => text !== c.evidence?.text);
  const where = c.evidence?.section ? `, §${c.evidence.section}` : '';
  return h(
    'details',
    { class: `case${c.asExpected ? '' : ' missed'}` },
    h('summary', {}, h('span', { class: 'case-id' }, c.id), h('span', { class: 'case-name' }, c.name), h('span', { class: 'case-got' }, c.reader && h('span', { class: 'miss' }, 'missed, says '), chip(c.got, c.reader ? 'plain' : TONES[c.got]!)), !c.asExpected && h('span', { class: 'target' }, `expected ${c.expected}`)),
    h(
      'div',
      { class: 'case-evidence' },
      c.claim && labelled('What the summary claims', c.claim),
      labelled(c.kind === 'quote' ? 'Quote it cites' : 'Sentence in the original report', c.quote),
      c.evidence ? labelled(`${c.evidence.label}${where}`, c.evidence.text) : h('p', { class: 'label' }, c.rule === 'missing' ? 'The section is gone from the new version.' : 'No sentence in the report comes close.'),
      added.length > 0 && labelled('Also new in this version', added.join(' ')),
      c.reader && h('p', { class: 'reader' }, h('b', {}, 'A careful reader would say: '), c.reader),
    ),
  );
}

function scores(): HTMLElement {
  const board = scoreboard(extraction.claims, cases);
  const group = (caption: string, rows: Score[], draw = scoreRow) => h('table', {}, h('caption', {}, caption), h('tbody', {}, ...rows.map(draw)));
  const list = (title: string, note: string, results: CaseResult[], open = false) => h('details', { class: 'case-group', open }, h('summary', {}, `${title}: ${results.length} cases`), h('p', {}, note), ...results.map(caseRow));
  return h(
    'section',
    { class: 'scores', 'aria-labelledby': 'scores-title' },
    h('h2', { id: 'scores-title' }, 'Scoreboard'),
    h('p', {}, 'Your browser ran these checks when the page opened. They cover fictional test cases with answers fixed in advance, and they are not a measure of accuracy on real reports.'),
    h('div', { class: 'boards' }, group('The Maplewood demo', board.demo), group('Set 1: cases built to fool it', board.adversarial), group('Set 2: more traps, added Dec 27', board.set2), group('Known limits, counted apart', board.limits, limitRow)),
    h('p', { class: 'label' }, 'Open a case to see the quotes behind its result.'),
    list('Known limits', "GroundCheck gets these wrong or can't see the problem. A real quote can sit under a claim that it doesn't support. We predicted all of them before running them.", cases.limits, true),
    list('Set 2', 'Shifted dates, swapped totals, dropped hedges, correction notes and clean matches. We wrote them by hand, and no model extracted them.', cases.set2),
    list('Set 1', 'The cases from the first version.', cases.set1),
  );
}

document.getElementById('app')!.append(
  h(
    'header',
    {},
    h('p', { class: 'brand' }, 'GroundCheck'),
    h('h1', {}, 'The report was corrected. Your summary still says 18 percent.'),
    h('p', { class: 'lede' }, 'A community newsroom shares an AI summary of a city report. Then the city corrects the report. GroundCheck shows which claims lost their evidence, which kept it, and which nobody can assess.'),
  ),
  h('div', { class: 'bar' }, tabs, tally),
  h(
    'section',
    { class: 'breakdown', 'aria-labelledby': 'breakdown-title' },
    h('h2', { id: 'breakdown-title' }, 'Each claim, before and after the correction'),
    h('div', { id: 'badges' }),
    h('div', { class: 'bars' }, h('p', { class: 'bar-label' }, 'Before'), before, h('p', { class: 'bar-label' }, 'After'), after),
    changes,
    h(
      'div',
      { class: 'downloads' },
      h('p', {}, h('b', {}, 'Take the verdicts with you. '), 'Attach them to a pull request, a briefing or a filing before it goes out.'),
      h('button', { type: 'button', class: 'secondary', click: () => download('json') }, 'Download JSON'),
      h('button', { type: 'button', class: 'secondary', click: () => download('md') }, 'Download Markdown'),
    ),
  ),
  trust(),
  h(
    'main',
    {},
    h('section', { class: 'panel', 'aria-labelledby': 'claims-title' }, h('h2', { id: 'claims-title' }, 'The summary, claim by claim'), h('p', { class: 'provenance' }, 'An example summary, written for this demo with one invented quote.'), limit, cards),
    report,
  ),
  h(
    'section',
    { class: 'uncertain', 'aria-labelledby': 'uncertain-title' },
    h('h2', { id: 'uncertain-title' }, 'Uncertain / cannot assess'),
    h('p', {}, 'These claims have no evidence that the code can follow right now. Someone has to look.'),
    uncertain,
    h('h3', {}, 'What GroundCheck never decides'),
    h(
      'ul',
      { class: 'never' },
      h('li', {}, 'Whether a quote supports its claim. It only checks that the sentence is there.'),
      h('li', {}, 'Whether a claim is true. It has the report and nothing else.'),
      h('li', {}, 'Whether a correction elsewhere in the report undermines a sentence that stayed the same.'),
    ),
  ),
  scores(),
  h('footer', {}, h('p', {}, 'AI copies out the claims and quotes. Deterministic code makes every decision. Maplewood, its report and the summary are fictional. We wrote the summary as an example and gave it one invented quote on purpose.')),
);
renderReport();
render();
