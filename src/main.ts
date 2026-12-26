import './style.css';
import { MATCHER_CASES, REVISION_CASES } from '../fixtures/adversarial';
import { REPORTS, SUMMARY } from './data';
import { loadRecording, parseReport, standIn, type Extraction, type RejectReason } from './engine';
import { review, runMatcherCase, runRevisionCase, scoreboard, type ReviewedClaim, type Score } from './scoreboard';
import { h, markNewWords } from './ui';

const files = import.meta.glob('../fixtures/recording.json', { eager: true, import: 'default' });
const recording = Object.values(files)[0];
const extraction: Extraction = recording ? loadRecording(recording, SUMMARY) : standIn(SUMMARY);
const original = parseReport(REPORTS.v1);

type View = 'original' | 'corrected' | 'cosmetic';
const VIEWS: Record<View, { tab: string; title: string; text: string }> = {
  original: { tab: 'Original', title: 'The city report, as first published', text: REPORTS.v1 },
  corrected: { tab: 'Correction', title: 'The city report, corrected', text: REPORTS.v2 },
  cosmetic: { tab: 'Cosmetic edit', title: 'The corrected report, with a new headline, introduction and heading', text: REPORTS.cosmetic },
};

let view: View = 'original';
let text = VIEWS.original.text;
let shown: string[] = [];

const REJECTED: Record<RejectReason, string> = {
  empty: 'The summary cites no quote for this claim.',
  fragment: 'This is only part of a sentence in the report.',
  'several-sentences': 'This joins several sentences into one quote.',
  'letter-case': 'The letter case differs from the report.',
  'not-found': 'The report has no such sentence. This quote was invented.',
};

const quote = (...children: (Node | string)[]) => h('blockquote', {}, ...children);
const labelled = (label: string, ...children: (Node | string)[]) => h('div', { class: 'evidence' }, h('p', { class: 'label' }, label), quote(...children));

/** What the card shows for one claim: a status, a plain reason and the evidence behind them. */
function verdict(item: ReviewedClaim): { status: string; tone: string; reason: string; extra: Node | null } {
  const { check, assessment } = item;
  if (check.status === 'NOT VERIFIED') {
    const extra = check.closest && labelled(`Closest real sentence, §${check.closest.section ?? 'intro'}, for context only`, check.closest.text);
    return view === 'original'
      ? { status: 'NOT VERIFIED', tone: 'rejected', reason: REJECTED[check.reason], extra }
      : { status: 'NOT REASSESSED', tone: 'rejected', reason: 'Its quote was never in the report, so there is no support to follow.', extra: null };
  }
  const section = `§${check.sentence.section}`;
  if (!assessment) return { status: 'QUOTE VERIFIED', tone: 'good', reason: `This exact sentence is in ${section} of the report.`, extra: null };
  switch (assessment.reason) {
    case 'unchanged':
      return { status: 'SURVIVING', tone: 'good', reason: `Support unchanged. The sentence is still in ${section}.`, extra: null };
    case 'moved':
      return { status: 'SURVIVING', tone: 'good', reason: `Support unchanged. The sentence moved from ${section} to ${assessment.sentence?.section ? `§${assessment.sentence.section}` : 'the introduction'}.`, extra: null };
    case 'withdrawn':
      return { status: 'CANNOT ASSESS', tone: 'unknown', reason: `The city withdrew ${section}. The support is gone, but nothing contradicts the claim.`, extra: assessment.sentence && labelled(`${section} now says only`, assessment.sentence.text) };
    case 'missing':
      return { status: 'CANNOT ASSESS', tone: 'unknown', reason: `${section} is no longer in the report, so there is nothing to compare.`, extra: null };
    case 'changed':
      return {
        status: 'EXPIRED',
        tone: 'expired',
        reason: `The sentence in ${section} changed. Review this claim before anyone shares it again.`,
        extra: assessment.sentence && labelled('Closest sentence now, for context only', ...markNewWords(check.sentence.text, assessment.sentence.text)),
      };
  }
}

function card(item: ReviewedClaim, index: number): HTMLElement {
  const { status, tone, reason, extra } = verdict(item);
  const changed = shown[index] !== undefined && shown[index] !== status;
  shown[index] = status;
  const verified = item.check.status === 'QUOTE VERIFIED';
  return h(
    'li',
    { class: `card ${tone}${changed ? ' changed' : ''}` },
    h('div', { class: 'card-head' }, h('span', { class: 'number' }, String(index + 1)), h('strong', { class: 'status' }, status)),
    h('p', { class: 'claim' }, item.claim),
    h('p', { class: 'reason' }, reason),
    item.quote === item.claim ? h('p', { class: 'label' }, 'The summary cites this same sentence as its quote.') : labelled('Quote the summary cites', item.quote),
    extra,
    view === 'original' && verified && h('button', { class: 'link', type: 'button', click: () => point(index) }, 'Show it in the report'),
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

function point(index: number) {
  const target = document.getElementById(`support-${index + 1}`);
  document.querySelectorAll('.pointed').forEach((el) => el.classList.remove('pointed'));
  target?.classList.add('pointed');
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

const tally = h('p', { class: 'tally', 'aria-live': 'polite' });
const tabButtons = Object.fromEntries((Object.keys(VIEWS) as View[]).map((v) => [v, h('button', { type: 'button', click: () => select(v) }, VIEWS[v].tab)])) as Record<View, HTMLButtonElement>;
const tabs = h('div', { class: 'tabs', role: 'group', 'aria-label': 'Report version' }, ...Object.values(tabButtons));
const cards = h('ol', { class: 'cards' });
const limit = h('p', { class: 'limit' });
const report = h('section', { class: 'panel report', 'aria-labelledby': 'report-title' });

function select(next: View) {
  view = next;
  text = VIEWS[next].text;
  renderReport();
  render();
  // The button that was pressed may be gone, so keep keyboard users in place.
  tabButtons[next].focus({ preventScroll: true });
}

function render() {
  const items = review(extraction.claims, original, view === 'original' ? null : parseReport(text));
  cards.replaceChildren(...items.map(card));

  const count = (status: string) => shown.filter((s) => s === status).length;
  tally.textContent =
    view === 'original'
      ? `${count('QUOTE VERIFIED')} of ${items.length} quotes verified, ${count('NOT VERIFIED')} rejected`
      : `${count('SURVIVING')} surviving, ${count('EXPIRED')} expired, ${count('CANNOT ASSESS')} cannot assess`;
  limit.textContent =
    view === 'original'
      ? "QUOTE VERIFIED means this exact sentence is in the report. It doesn't mean the sentence supports the claim."
      : "SURVIVING means the quoted support is unchanged, not that the claim is true. EXPIRED means review it again, not that it's false.";

  for (const [v, button] of Object.entries(tabButtons)) button.setAttribute('aria-pressed', String(v === view));
  const undo = document.getElementById('undo');
  if (undo) undo.hidden = text === VIEWS[view].text;
}

function renderReport() {
  const title = h('h2', { id: 'report-title' }, VIEWS[view].title);
  if (view === 'original') {
    const items = review(extraction.claims, original, null);
    report.replaceChildren(title, h('button', { class: 'primary', type: 'button', click: () => select('corrected') }, 'Publish the correction'), readable(items));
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

function provenance(): HTMLElement {
  if (!extraction.recorded) {
    return h('p', { class: 'provenance stand-in' }, h('strong', {}, 'Test fixture. '), 'There is no recorded Adaption run yet, so these claims are read straight from the summary.');
  }
  const when = new Date(extraction.requestedAt!);
  const date = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Toronto' }).format(when);
  return h(
    'p',
    { class: 'provenance' },
    h('strong', {}, 'Recorded run. '),
    `Adaption's ${extraction.model} copied these claims and quotes out of the summary on `,
    h('time', { datetime: extraction.requestedAt! }, `${date} ET`),
    '. This page replays that output and never calls a model.',
  );
}

function scoreRow(s: Score): HTMLElement {
  const met = s.count === s.target;
  return h('tr', { class: met ? '' : 'missed' }, h('th', { scope: 'row' }, s.label), h('td', {}, h('b', {}, String(s.count)), ` of ${s.of}`), h('td', { class: 'target' }, met ? 'as expected' : `expected ${s.target}`));
}

function scores(): HTMLElement {
  const board = scoreboard(extraction.claims);
  const group = (caption: string, rows: Score[]) => h('table', {}, h('caption', {}, caption), h('tbody', {}, ...rows.map(scoreRow)));
  const row = (id: string, name: string, expected: string, got: string) =>
    h('tr', { class: got === expected ? '' : 'missed' }, h('th', { scope: 'row' }, h('span', { class: 'case-id' }, id), ` ${name}`), h('td', {}, got), h('td', { class: 'target' }, got === expected ? 'as expected' : `expected ${expected}`));
  return h(
    'section',
    { class: 'scores', 'aria-labelledby': 'scores-title' },
    h('h2', { id: 'scores-title' }, 'Scoreboard'),
    h('p', {}, 'Your browser ran these checks when the page opened. They cover fictional test cases with answers fixed in advance, and they are not a measure of accuracy on real reports.'),
    h('div', { class: 'boards' }, group('The Maplewood demo', board.demo), group('Cases built to fool it', board.adversarial)),
    h(
      'details',
      {},
      h('summary', {}, `See all ${MATCHER_CASES.length + REVISION_CASES.length} test cases`),
      h('table', { class: 'cases' }, h('tbody', {}, ...MATCHER_CASES.map((c) => row(c.id, c.name, c.expected, runMatcherCase(c))), ...REVISION_CASES.map((c) => row(c.id, c.name, c.expected, runRevisionCase(c))))),
    ),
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
    'main',
    {},
    h('section', { class: 'panel', 'aria-labelledby': 'claims-title' }, h('h2', { id: 'claims-title' }, 'The summary, claim by claim'), h('p', { class: 'provenance' }, 'An example summary, written for this demo with one invented quote.'), provenance(), limit, cards),
    report,
  ),
  scores(),
  h('footer', {}, h('p', {}, 'AI copies out the claims and quotes. Deterministic code makes every decision. Maplewood, its report and the summary are fictional. We wrote the summary as an example and gave it one invented quote on purpose.')),
);
renderReport();
render();
