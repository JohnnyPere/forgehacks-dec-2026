// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest';

const statuses = () => [...document.querySelectorAll('.status')].map((el) => el.textContent);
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
    expect(document.querySelectorAll('.boards tr')).toHaveLength(9);
    expect(document.querySelectorAll('.cases tr')).toHaveLength(17);
  });
});
