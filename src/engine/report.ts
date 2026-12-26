import { normalize } from './normalize';

export interface Sentence {
  text: string;
  /** Section number, or null for text above the first section. */
  section: string | null;
  /** Position in the report text. Always computed here, never by a model. */
  start: number;
  end: number;
}

export interface Section {
  id: string;
  heading: string;
  sentences: Sentence[];
  withdrawn: boolean;
}

export interface Report {
  text: string;
  sections: Section[];
  /** Every sentence in the report, in order. */
  sentences: Sentence[];
}

const HEADING = /^[ \t]*§[ \t]*(\d+)\b[ \t]*(.*)$/;
/**
 * "This section was withdrawn…", or a bare notice such as "Retracted." or
 * "Removed pending review". Anything looser would swallow real sentences like
 * "Removed snow filled 40 trucks." and hide a change that should expire a claim.
 */
const WITHDRAWN = /^(?:This section (?:was|is|has been) (?:withdrawn|retracted|removed|deleted)\b[^.!?]*|(?:withdrawn|retracted|removed|deleted)(?: pending [^.!?]*)?)\.?$/i;
/** Abbreviations that end in a period without ending the sentence. */
const ABBREVIATION = /(?:^|[\s("'])(?:approx|e\.g|i\.e|vs|Dr|Mr|Mrs|Ms|No)\.$/;

/** Splits one block of prose. A period inside a number never ends a sentence. */
function splitSentences(text: string, offset: number, section: string | null): Sentence[] {
  const sentences: Sentence[] = [];
  const push = (from: number, to: number) => {
    const raw = text.slice(from, to);
    const start = from + (raw.length - raw.trimStart().length);
    const end = from + raw.trimEnd().length;
    if (end > start && normalize(text.slice(start, end))) {
      sentences.push({ text: text.slice(start, end), section, start: offset + start, end: offset + end });
    }
  };
  let from = 0;
  for (const match of text.matchAll(/[.!?]+["'”’)\]]*(?=\s|$)/g)) {
    const to = match.index + match[0].length;
    if (ABBREVIATION.test(text.slice(from, to))) continue;
    push(from, to);
    from = to;
  }
  push(from, text.length);
  return sentences;
}

/** Reads a report. Sections start at lines like "§2 Road salt" and are identified by number. */
export function parseReport(text: string): Report {
  const sections: Section[] = [];
  const sentences: Sentence[] = [];
  let current: Section | null = null;
  let blockStart = 0;
  let block = '';

  const closeBlock = () => {
    const found = splitSentences(block, blockStart, current?.id ?? null);
    sentences.push(...found);
    current?.sentences.push(...found);
    block = '';
  };

  let position = 0;
  for (const line of text.split('\n')) {
    const heading = HEADING.exec(line.replace(/\r$/, ''));
    if (heading) {
      closeBlock();
      current = { id: heading[1]!, heading: heading[2]!.trim(), sentences: [], withdrawn: false };
      sections.push(current);
    } else if (!line.trim()) {
      closeBlock();
    } else {
      if (!block) blockStart = position;
      block += line + '\n';
    }
    position += line.length + 1;
  }
  closeBlock();

  for (const section of sections) {
    // Only a section whose whole body is the notice counts as withdrawn.
    section.withdrawn = section.sentences.length === 1 && WITHDRAWN.test(normalize(section.sentences[0]!.text));
  }
  return { text, sections, sentences };
}
