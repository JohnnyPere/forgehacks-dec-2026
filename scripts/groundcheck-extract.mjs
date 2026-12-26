// GroundCheck: makes the one recorded Adaption extraction.
//
//   node groundcheck-extract.mjs [--model <id>] [--no-schema] [--again]
//
// It needs Node 18 or later and ADAPTION_API_KEY in the environment. The key is
// sent only to Adaption, and is never printed or written to a file.
// It works from any folder and saves its result beside itself.
//
// No static imports, so it runs whatever extension a browser saves it with.

const API = 'https://api.prod.adaptionlabs.ai/api/v1';
const PREFERRED_MODEL = 'qwen3.5-397b';
const TIMEOUT_MS = 15_000;
const OUTPUT = 'groundcheck-recording.json';
const FAILED_OUTPUT = 'groundcheck-failed-run.json';

// Must stay identical to fixtures/summary.txt. A test compares the two.
const SUMMARY = `AI summary of the Maplewood Winter Services Update

1. Crews cleared 412 km of arterial roads within 12 hours of the storm.
Source: "Crews cleared 412 km of arterial roads within 12 hours of the December 18 storm."

2. The city reduced road salt use by 18 percent compared with last winter.
Source: "The city reduced road salt use by 18 percent compared with last winter."

3. The overnight parking ban pilot cut noise complaints by a third.
Source: "The overnight parking ban pilot cut noise complaints by a third."

4. The report guarantees every residential street will be plowed within 6 hours.
Source: "The city guarantees plowing within 6 hours."
`;
const EXPECTED_CLAIMS = 4;

const INSTRUCTIONS = [
  'You copy data out of a summary. The user message is an AI-written summary with numbered claims.',
  'Each claim is followed by the source quotation that the summary cites for it.',
  'Return every claim in order, with its text and its cited quotation.',
  'Copy both character for character, without the number, the word Source or the outer quotation marks.',
  'Do not correct, check, shorten, merge, add or drop anything, even if a claim or a quotation looks wrong.',
  'Reply with JSON only, in this form: {"claims":[{"claim":"...","quote":"..."}]}',
].join(' ');

const SCHEMA = {
  type: 'object',
  properties: {
    claims: {
      type: 'array',
      items: {
        type: 'object',
        properties: { claim: { type: 'string' }, quote: { type: 'string' } },
        required: ['claim', 'quote'],
        additionalProperties: false,
      },
    },
  },
  required: ['claims'],
  additionalProperties: false,
};

// The only two places that know the endpoint's shape. To move to another
// endpoint, change these.
function buildRequest(model, useSchema) {
  const body = {
    model,
    messages: [
      { role: 'system', content: INSTRUCTIONS },
      { role: 'user', content: SUMMARY },
    ],
  };
  if (useSchema) {
    body.response_format = {
      type: 'json_schema',
      json_schema: { name: 'claims', strict: true, schema: SCHEMA },
    };
  }
  return { path: '/chat/completions', body };
}
function readReply(reply) {
  const choice = reply?.choices?.[0];
  return { text: choice?.message?.content, finish: choice?.finish_reason, model: reply?.model };
}

/** Returns a list of problems. An empty list means the output is a faithful copy. */
function checkOutput(output) {
  if (!output || typeof output !== 'object' || !Array.isArray(output.claims)) {
    return ['The output has no list of claims.'];
  }
  const problems = [];
  if (Object.keys(output).length !== 1) problems.push('The output has fields besides claims.');
  if (output.claims.length !== EXPECTED_CLAIMS) {
    problems.push(`Expected ${EXPECTED_CLAIMS} claims and got ${output.claims.length}.`);
  }
  const entries = [...SUMMARY.matchAll(/^\d+\. (.+)\nSource: "(.+)"$/gm)];
  output.claims.forEach((item, i) => {
    const n = i + 1;
    if (!item || typeof item !== 'object' || typeof item.claim !== 'string' || typeof item.quote !== 'string') {
      problems.push(`Claim ${n} needs a claim and a quote, both as text.`);
      return;
    }
    if (Object.keys(item).length !== 2) problems.push(`Claim ${n} has extra fields.`);
    if (item.claim !== entries[i]?.[1]) problems.push(`Claim ${n} is not an exact copy of the summary's claim.`);
    if (item.quote !== entries[i]?.[2]) problems.push(`Claim ${n}'s quote is not an exact copy of the summary's quote.`);
  });
  return problems;
}

class Stop extends Error {}

async function main() {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const args = process.argv.slice(2);
  const flag = (name) => args.includes(name);
  const option = (name) => (flag(name) ? args[args.indexOf(name) + 1] : undefined);
  const known = ['--model', '--no-schema', '--again', '--test-server'];
  const stray = args.find((a, i) => a.startsWith('--') ? !known.includes(a) : !['--model', '--test-server'].includes(args[i - 1]));
  if (stray) throw new Stop(`I don't know the option ${stray}. Nothing was sent.`);

  // Tests point this at a fake server on this machine. Any other host is refused,
  // and the file is marked as a test, so it can't pass as a recorded run.
  const testServer = option('--test-server');
  if (testServer && !/^http:\/\/127\.0\.0\.1:\d+$/.test(testServer)) throw new Stop('--test-server only takes a server on this machine.');
  const base = testServer ?? API;

  const major = Number(process.versions.node.split('.')[0]);
  if (major < 18) throw new Stop(`This needs Node 18 or later, and this is Node ${process.versions.node}.`);
  console.log(`1 of 4  Node ${process.versions.node} is fine.`);

  const key = (process.env.ADAPTION_API_KEY ?? '').trim();
  if (!key) {
    throw new Stop('ADAPTION_API_KEY is not set in this window. Close PowerShell, open a new one and run the same command. Nothing was sent.');
  }
  if (/[^\x21-\x7e]/.test(key)) throw new Stop('ADAPTION_API_KEY has a space or an odd character inside it. Set it again. Nothing was sent.');
  console.log('2 of 4  The key is set.');

  const folder = path.dirname(path.resolve(process.argv[1]));
  const outFile = path.join(folder, OUTPUT);
  if (fs.existsSync(outFile) && !flag('--again')) {
    throw new Stop(`There is already a recorded run, so nothing was sent. Send me this file:\n${outFile}`);
  }

  const hide = (text) => String(text).split(key).join('[key hidden]');
  async function call(what, urlPath, body) {
    const started = Date.now();
    let response, text;
    try {
      response = await fetch(base + urlPath, {
        method: body ? 'POST' : 'GET',
        headers: { Authorization: `Bearer ${key}`, ...(body && { 'Content-Type': 'application/json' }) },
        body: body && JSON.stringify(body),
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      text = await response.text();
    } catch (error) {
      if (error?.name === 'TimeoutError') throw new Stop(`${what} took longer than 15 seconds, so I stopped it.`);
      throw new Stop(`${what} could not reach Adaption: ${hide(error?.cause?.code ?? error?.message)}`);
    }
    if (!response.ok) {
      const reason = { 401: 'the key was refused', 403: 'the key has no access', 402: 'the account is out of credits', 429: 'too many requests' }[response.status];
      const stop = new Stop(`${what} failed with ${response.status}${reason ? `: ${reason}` : ''}.\n${hide(text).slice(0, 600)}`);
      stop.status = response.status;
      throw stop;
    }
    try {
      return { json: JSON.parse(text), ms: Date.now() - started };
    } catch {
      throw new Stop(`${what} returned something that isn't JSON.\n${hide(text).slice(0, 600)}`);
    }
  }

  const list = await call('The model list', '/models?type=hosted');
  const models = Array.isArray(list.json?.data) ? list.json.data.map((m) => m?.id).filter(Boolean) : [];
  if (!models.length) throw new Stop('Adaption listed no models for this key. No extraction was sent.');
  const wanted = option('--model');
  if (wanted && !models.includes(wanted)) {
    throw new Stop(`This key can't use ${wanted}. No extraction was sent.\nModels it can use:\n  ${models.join('\n  ')}`);
  }
  const model = wanted ?? (models.includes(PREFERRED_MODEL) ? PREFERRED_MODEL : models[0]);
  console.log(`3 of 4  The key works. Using ${model}, from ${models.length} available.`);

  const useSchema = !flag('--no-schema');
  const { path: urlPath, body } = buildRequest(model, useSchema);
  const others = `Other models this key can use:\n  ${models.filter((m) => m !== model).join('\n  ') || '(none)'}`;
  const requestedAt = new Date().toISOString();
  console.log('4 of 4  Making the one extraction call. This takes up to 15 seconds.');
  let result;
  try {
    result = await call('The extraction', urlPath, body);
  } catch (error) {
    if (!(error instanceof Stop)) throw error;
    const hint = useSchema && [400, 422].includes(error.status) ? 'The model may not take our format. You can run it again with --no-schema at the end.\n' : '';
    throw new Stop(`${error.message}\n${hint}You can also run it again with --model and another name.\n${others}`);
  }

  const reply = readReply(result.json);
  let output, problems;
  try {
    output = JSON.parse(reply.text);
    problems = checkOutput(output);
  } catch {
    problems = ['The reply is not JSON.'];
  }
  if (reply.finish !== 'stop') problems.push(`The model stopped early (${reply.finish}).`);

  const record = {
    kind: testServer ? 'test-fixture' : 'recorded-extraction',
    provider: 'Adaption',
    endpoint: `POST /api/v1${urlPath}`,
    requestedModel: model,
    model: reply.model ?? null,
    requestedAt,
    durationMs: result.ms,
    responseId: result.json?.id ?? null,
    schemaEnforced: useSchema,
    usage: result.json?.usage ?? null,
    input: { instructions: INSTRUCTIONS, summary: SUMMARY },
    rawOutput: reply.text ?? null,
    output: output ?? null,
  };
  const save = (name, data) => {
    const file = path.join(folder, name);
    fs.writeFileSync(file, hide(JSON.stringify(data, null, 2)) + '\n');
    return file;
  };
  if (problems.length) {
    const file = save(FAILED_OUTPUT, { ...record, kind: 'failed-run', problems });
    throw new Stop(`The model replied, but its output failed our check, so it is NOT a recorded run.\n- ${problems.join('\n- ')}\nSend me this file:\n${file}\nYou can also run it again with --model and another name.\n${others}`);
  }
  const file = save(OUTPUT, record);
  console.log(`\nDone. ${output.claims.length} of ${EXPECTED_CLAIMS} claims were copied exactly.\nModel: ${record.model ?? model}\nTime:  ${requestedAt}\nSend me this file:\n${file}`);
}

main().catch((error) => {
  console.error(error instanceof Stop ? `\nStopped. ${error.message}` : `\nStopped by an unexpected error: ${error?.message}`);
  process.exitCode = 1;
});
