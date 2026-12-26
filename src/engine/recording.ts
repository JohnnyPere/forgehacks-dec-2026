export interface Claim {
  claim: string;
  quote: string;
}

export interface Extraction {
  /** True only for output that really came back from Adaption. */
  recorded: boolean;
  model: string | null;
  requestedAt: string | null;
  claims: Claim[];
}

/** Reads the numbered claims and cited quotes straight out of the summary. */
export function readSummary(summary: string): Claim[] {
  return [...summary.matchAll(/^\d+\. (.+)\nSource: "(.+)"$/gm)].map((m) => ({ claim: m[1]!, quote: m[2]! }));
}

/**
 * Accepts a file saved by scripts/groundcheck-extract.mjs.
 * Throws unless it is a real run on this exact summary that copied every claim
 * and quote exactly, so a stand-in can never be shown as recorded.
 */
export function loadRecording(file: unknown, summary: string): Extraction {
  const record = file as {
    kind?: unknown;
    provider?: unknown;
    model?: unknown;
    requestedAt?: unknown;
    input?: { summary?: unknown };
    rawOutput?: unknown;
  } | null;
  if (record?.kind !== 'recorded-extraction' || record.provider !== 'Adaption') throw new Error('Not a recorded Adaption run.');
  if (typeof record.model !== 'string' || !record.model) throw new Error('The recording has no model name.');
  if (typeof record.requestedAt !== 'string' || Number.isNaN(Date.parse(record.requestedAt))) throw new Error('The recording has no valid time.');
  if (record.input?.summary !== summary) throw new Error('The recording was made from a different summary.');

  // The raw reply is the evidence, so the claims are read from it and nothing else.
  const claims = (JSON.parse(String(record.rawOutput)) as { claims?: Claim[] } | null)?.claims;
  const expected = readSummary(summary);
  const faithful =
    Array.isArray(claims) &&
    claims.length === expected.length &&
    expected.every((e, i) => claims[i]?.claim === e.claim && claims[i]?.quote === e.quote);
  if (!faithful) throw new Error('The recorded output is not an exact copy of the summary.');
  return { recorded: true, model: record.model, requestedAt: record.requestedAt, claims };
}

/** Used until a real run exists. The page labels it as a test fixture. */
export function standIn(summary: string): Extraction {
  return { recorded: false, model: null, requestedAt: null, claims: readSummary(summary) };
}
