// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest';

const statuses = () => [...document.querySelectorAll('.card .status')].map((el) => el.textContent);
const press = (label: string) => {
  const button = [...document.querySelectorAll('button')].find((b) => b.textContent === label);
  if (!button) throw new Error(`No button "${label}"`);
  button.click();
};
const box = () => document.querySelector<HTMLTextAreaElement>('#revised')!;
const type = (text: string) => {
  box().value = text;
  box().dispatchEvent(new Event('input'));
};
const CORRECTED = ['SURVIVING', 'EXPIRED', 'CANNOT ASSESS', 'NOT REASSESSED'];

describe('page', () => {
  beforeAll(async () => {
    document.body.innerHTML = '<div id="app"></div>';
    await import('../src/main');
  });
  it('opens on the original report with one quote rejected', () => {
    expect(statuses()).toEqual(['QUOTE VERIFIED', 'QUOTE VERIFIED', 'QUOTE VERIFIED', 'NOT VERIFIED']);
    expect(document.querySelectorAll('.report-text mark')).toHaveLength(3);
  });
  it('says the summary is an example and states the limit of a verified quote', () => {
    expect(document.body.textContent).toContain('written for this demo with one invented quote');
    expect(document.body.textContent).toContain("It doesn't mean the sentence supports the claim.");
  });
  it('says the claims are a recorded run, with its model and time', () => {
    const note = document.body.textContent;
    expect(note).toContain('Recorded run.');
    expect(note).toContain('qwen3.5-397b');
    expect(note).toContain('Dec 26, 2026');
  });
  it('updates every claim when the correction is published', () => {
    press('Publish the correction');
    expect(statuses()).toEqual(CORRECTED);
    expect(document.querySelector('.card.expired mark')?.textContent).toBe('8');
  });
  it('responds to an edit, and to undoing it', () => {
    type(box().value.replace('412 km', '413 km'));
    expect(statuses()[0]).toBe('EXPIRED');
    press('Undo my edits');
    expect(statuses()).toEqual(CORRECTED);
  });
  it('treats markup typed into the report as text', () => {
    type('§1 Snow clearing\nCrews <img src=x onerror=alert(1)> cleared 412 km of arterial roads.');
    expect(document.querySelector('img')).toBeNull();
    expect(statuses()[0]).toBe('EXPIRED');
  });
  it('changes nothing for a cosmetic edit', () => {
    press('Cosmetic edit');
    expect(statuses()).toEqual(CORRECTED);
  });
  it('shows every scoreboard row as expected', () => {
    expect(document.querySelectorAll('.missed')).toHaveLength(0);
    expect(document.querySelectorAll('.boards tr')).toHaveLength(13);
    expect(document.querySelectorAll('.case')).toHaveLength(42);
  });
  it('shows what the correction did to each claim, under the headline', () => {
    press('Before the correction');
    expect(document.querySelector('.badges')?.textContent).toBe('3 of 4 quotes verified 1 of 4 not verified');
    press('After the correction');
    expect(document.querySelector('.badges')?.textContent).toBe('1 of 3 surviving 1 of 3 expired 1 of 3 cannot assess');
    expect([...document.querySelectorAll('.change-text')].map((el) => el.textContent)).toEqual(['§1 kept its sentence', '§2 changed: 18 → 8', '§5 was withdrawn', 'Its quote was never in the report']);
  });
  it('keeps the bars, rows and cards in step while the report is edited', () => {
    type(box().value.replace('412 km', '413 km'));
    expect(document.querySelector('.change-text')?.textContent).toBe('§1 changed: 412 → 413');
    expect(document.querySelector('.bars > div .expired')?.textContent).toBe('Claim 1 EXPIRED');
    press('Undo my edits');
  });
  it('lists every claim without an answer, with its reason', () => {
    const open = [...document.querySelectorAll('.uncertain-list li')].map((el) => el.textContent);
    expect(open).toHaveLength(2);
    expect(open[0]).toContain('The city withdrew §5.');
    expect(open[1]).toContain('Its quote was never in the report');
  });
  it('says what the score does not mean, and shows the known limits apart', () => {
    expect(document.querySelector('.trust')?.textContent).toContain('35 of 35 came out as expected, and 7 more show known limits');
    expect(document.querySelector('.trust')?.textContent).toContain("isn't a measure of accuracy on real reports");
    expect(document.querySelectorAll('.case .reader')).toHaveLength(7);
  });
  it('downloads the verdicts on screen', () => {
    const saved: string[] = [];
    URL.createObjectURL = () => 'blob:x';
    URL.revokeObjectURL = () => {};
    HTMLAnchorElement.prototype.click = function () {
      saved.push(this.download);
    };
    press('Download JSON');
    press('Download Markdown');
    expect(saved).toEqual(['groundcheck-after-the-correction.json', 'groundcheck-after-the-correction.md']);
  });
});
