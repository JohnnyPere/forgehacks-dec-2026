import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SUMMARY } from '../src/data';
import { loadRecording, readSummary, type Claim } from '../src/engine';

const KEY = 'test-key-that-must-never-leak';
type Reply = (post: { response_format?: unknown }) => { status?: number; content?: string; finish?: string };

/** Runs the real script against a fake Adaption server on this machine. */
async function run(reply: Reply, { key = KEY, args = [] as string[] } = {}) {
  const folder = mkdtempSync(join(tmpdir(), 'groundcheck '));
  const script = join(folder, 'groundcheck-extract.mjs');
  copyFileSync('scripts/groundcheck-extract.mjs', script);
  let posts = 0;
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk)).on('end', () => {
      res.setHeader('content-type', 'application/json');
      if (req.headers.authorization !== `Bearer ${KEY}`) return void res.writeHead(401).end(JSON.stringify({ got: req.headers.authorization }));
      if (req.method === 'GET') return void res.end(JSON.stringify({ data: [{ id: 'model-a' }, { id: 'qwen3.5-397b' }] }));
      posts++;
      const { status = 200, content, finish = 'stop' } = reply(JSON.parse(body));
      res.writeHead(status).end(JSON.stringify({ id: 'x', model: 'fake', choices: [{ index: 0, finish_reason: finish, message: { content } }] }));
    });
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const start = () =>
    new Promise<{ code: number | null; text: string }>((done) => {
      const child = spawn(process.execPath, [script, '--test-server', url, ...args], { env: { ...process.env, ADAPTION_API_KEY: key } });
      let text = '';
      child.stdout.on('data', (d) => (text += d));
      child.stderr.on('data', (d) => (text += d));
      child.on('close', (code) => done({ code, text }));
    });
  const first = await start();
  const again = first.code === 0 ? await start() : null;
  server.close();
  const read = (name: string) => (existsSync(join(folder, name)) ? JSON.parse(readFileSync(join(folder, name), 'utf8')) : null);
  const everything = first.text + readdirSync(folder).filter((f) => f.endsWith('.json')).map((f) => readFileSync(join(folder, f), 'utf8')).join('');
  return { ...first, again, posts, everything, recording: read('groundcheck-recording.json'), failed: read('groundcheck-failed-run.json') };
}

const copy = (change: (claims: Claim[]) => void = () => {}) => {
  const claims = readSummary(SUMMARY);
  change(claims);
  return { content: JSON.stringify({ claims }) };
};

describe.concurrent('extraction script', () => {
  it('saves a faithful copy after exactly one call, even when run twice', async () => {
    const r = await run(() => copy());
    expect(r.code).toBe(0);
    expect(r.posts).toBe(1);
    expect(r.again).toMatchObject({ code: 1 });
    expect(r.recording).toMatchObject({ model: 'fake', schemaEnforced: true });
    expect(Date.parse(r.recording.requestedAt)).toBeGreaterThan(0);
    expect(r.everything).not.toContain(KEY);
  });
  it('marks a run on a fake server so it can never be shown as recorded', async () => {
    const r = await run(() => copy());
    expect(r.recording.kind).toBe('test-fixture');
    expect(() => loadRecording(r.recording, SUMMARY)).toThrow('Not a recorded');
  });
  it('refuses output where the model repaired the fabricated quote', async () => {
    const r = await run(() => copy((c) => (c[3]!.quote = "Crews aim to begin residential plowing within 6 hours of a storm's end.")));
    expect(r.code).toBe(1);
    expect(r.recording).toBeNull();
    expect(r.failed.problems).toEqual(["Claim 4's quote is not an exact copy of the summary's quote."]);
  });
  it.each([
    ['prose around the JSON', { content: 'Sure! {}' }, 'not JSON'],
    ['null', { content: 'null' }, 'no list of claims'],
    ['a missing claim', copy((c) => c.pop()), 'got 3'],
    ['a cut-off reply', { ...copy(), finish: 'length' }, 'stopped early'],
  ])('refuses %s', async (_name, reply, message) => {
    const r = await run(() => reply);
    expect(r.code).toBe(1);
    expect(r.text).toContain(message);
    expect(r.recording).toBeNull();
  });
  it('explains a refused format, and can run without it', async () => {
    const picky: Reply = (post) => (post.response_format ? { status: 400 } : copy());
    expect((await run(picky)).text).toContain('--no-schema');
    expect((await run(picky, { args: ['--no-schema'] })).recording).toMatchObject({ schemaEnforced: false });
  });
  it('stops before the call when the key is missing or refused, and hides it', async () => {
    const missing = await run(() => copy(), { key: '' });
    const refused = await run(() => copy(), { key: 'wrong-key-value' });
    expect(missing.text).toContain('not set');
    expect(refused.text).toContain('the key was refused');
    expect(refused.everything).not.toContain('wrong-key-value');
    expect([missing.posts, refused.posts]).toEqual([0, 0]);
  });
});

describe('recording', () => {
  const real = {
    kind: 'recorded-extraction', provider: 'Adaption', model: 'm', requestedAt: '2026-12-26T22:00:00.000Z',
    input: { summary: SUMMARY }, rawOutput: JSON.stringify({ claims: readSummary(SUMMARY) }),
  };
  it('embeds exactly the summary on the page', () => {
    const script = readFileSync('scripts/groundcheck-extract.mjs', 'utf8');
    expect(/const SUMMARY = `([\s\S]*?)`;/.exec(script)?.[1]).toBe(SUMMARY);
  });
  it('accepts only a complete run on this summary', () => {
    expect(loadRecording(real, SUMMARY)).toMatchObject({ model: 'm' });
    for (const bad of [null, { ...real, kind: 'failed-run' }, { ...real, model: null }, { ...real, requestedAt: 'today' }, { ...real, input: { summary: 'other' } }, { ...real, rawOutput: '{"claims":[]}' }]) {
      expect(() => loadRecording(bad, SUMMARY)).toThrow();
    }
  });
  it('loads the committed run, made with this script\'s own instructions', () => {
    const run = JSON.parse(readFileSync('scripts/groundcheck-recording.json', 'utf8'));
    expect(loadRecording(run, SUMMARY)).toEqual({ model: 'qwen3.5-397b', requestedAt: '2026-12-26T22:54:17.920Z', claims: readSummary(SUMMARY) });
    const lines = [...readFileSync('scripts/groundcheck-extract.mjs', 'utf8').split('const INSTRUCTIONS')[1]!.split('].join')[0]!.matchAll(/^  '(.+)',$/gm)];
    expect(run.input.instructions).toBe(lines.map((m) => m[1]).join(' '));
  });
});
