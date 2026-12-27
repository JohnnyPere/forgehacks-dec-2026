import { describe, expect, it } from 'vitest';
import { buildBenchmark } from '../benchmarks/build';
import { LIMIT_CASES } from '../fixtures/adversarial-v2';
import { runCases } from '../src/cases';
import { SUMMARY } from '../src/data';
import { readSummary } from '../src/engine';
import { scoreboard } from '../src/scoreboard';

const { set1, set2, limits } = runCases();

describe('test set 2', () => {
  it.each(set2.map((c) => [c.id, c.name, c] as const))('%s %s', (_id, _name, c) => {
    expect(c.got).toBe(c.expected);
  });
});

describe('known limits', () => {
  it.each(limits.map((c) => [c.id, c.name, c] as const))('%s is still missed, as predicted: %s', (_id, _name, c) => {
    expect(c.got).toBe(c.expected);
    expect(c.reader).toBeTruthy();
  });
  it('shows the correction note behind a miss', () => {
    expect(limits.find((c) => c.id === 'L5')?.newText).toEqual(['Correction, December 29: the road salt figure in section 2 should read 8 percent.']);
  });
  it('never counts one as passed', () => {
    const board = scoreboard(readSummary(SUMMARY));
    expect([...board.adversarial, ...board.set2].reduce((n, s) => n + s.of, 0)).toBe(set1.length + set2.length);
    expect(board.limits).toMatchObject([{ count: LIMIT_CASES.length, of: LIMIT_CASES.length }]);
  });
});

describe('published results', () => {
  it('has a different id for every case', () => {
    const ids = [...set1, ...set2, ...limits].map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('match a fresh run', async () => {
    const { json, markdown } = buildBenchmark();
    await expect(json).toMatchFileSnapshot('../benchmarks/adversarial_eval.json');
    await expect(markdown).toMatchFileSnapshot('../benchmarks/README.md');
  });
});
