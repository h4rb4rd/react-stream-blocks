import type {
  CodeBlock,
  ComponentBlock,
  StreamBlock,
  TextBlock,
} from './types';

/**
 * A block before deterministic ids (`block-0`, `block-1`, …) are assigned
 * in output order.
 */
type DraftBlock =
  | Omit<TextBlock, 'id'>
  | Omit<CodeBlock, 'id'>
  | Omit<ComponentBlock, 'id'>;

const FENCE = '```';
const COMPONENT_TAG = '<ui-component';
const CLOSING_TAG = '</ui-component>';

/**
 * Linear cursor scanner over the accumulated stream text.
 *
 * The input is walked once; every mode (text / code fence / ui-component
 * tag) only searches forward from its own position, so the whole parse is
 * O(N) with no global regular expressions. Unterminated fences, mid-tag
 * truncations, partial JSON in props and arbitrary mid-stream cuts are
 * therefore always safe: the scanner just reports what it has seen so far.
 */

/** Whitespace allowed between tag attributes. */
function isSpace(ch: string): boolean {
  return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r';
}

/**
 * `true` when the character right after `<ui-component` may legally start
 * the attribute area (or the input ends there mid-stream — also a tag).
 */
function isTagBoundary(ch: string | undefined): boolean {
  return ch === undefined || isSpace(ch) || ch === '/' || ch === '>';
}

/** First whitespace-delimited token of a fence info string (```ts …). */
function fenceLanguage(info: string): string {
  let start = 0;
  while (start < info.length && isSpace(info[start])) start += 1;
  let end = start;
  while (end < info.length && !isSpace(info[end])) end += 1;
  return info.slice(start, end);
}

/** Earliest position at/after `from` where a code fence or a real component tag starts. */
function findBlockStart(input: string, from: number): number {
  let best = -1;

  const fence = input.indexOf(FENCE, from);
  if (fence !== -1) best = fence;

  let tag = input.indexOf(COMPONENT_TAG, from);
  while (tag !== -1) {
    // `<ui-componentX` is plain text, not a tag — keep searching.
    if (isTagBoundary(input[tag + COMPONENT_TAG.length])) {
      if (best === -1 || tag < best) best = tag;
      break;
    }
    tag = input.indexOf(COMPONENT_TAG, tag + 1);
  }

  return best === -1 ? input.length : best;
}

/** Scan one code fence starting at `start` (which points at ```). */
function scanCodeBlock(
  input: string,
  start: number,
): { block: DraftBlock; end: number } {
  const infoEnd = input.indexOf('\n', start + FENCE.length);
  const info =
    infoEnd === -1
      ? input.slice(start + FENCE.length)
      : input.slice(start + FENCE.length, infoEnd);
  const language = fenceLanguage(info);

  // The fence line never terminated — nothing can follow in this input yet.
  if (infoEnd === -1) {
    return {
      block: {
        type: 'code',
        isComplete: false,
        raw: input.slice(start),
        language,
        code: '',
      },
      end: input.length,
    };
  }

  const contentStart = infoEnd + 1;

  // Look for a line that is exactly the closing fence.
  let lineStart = contentStart;
  let closingStart = -1;
  let closingEnd = -1;
  while (lineStart <= input.length) {
    const lineEnd = input.indexOf('\n', lineStart);
    const stop = lineEnd === -1 ? input.length : lineEnd;
    if (input.slice(lineStart, stop).trim() === FENCE) {
      closingStart = lineStart;
      closingEnd = stop;
      break;
    }
    if (lineEnd === -1) break;
    lineStart = lineEnd + 1;
  }

  if (closingStart === -1) {
    return {
      block: {
        type: 'code',
        isComplete: false,
        raw: input.slice(start),
        language,
        code: input.slice(contentStart),
      },
      end: input.length,
    };
  }

  // Drop the newline that terminates the last content line before the fence.
  const code =
    closingStart > contentStart
      ? input.slice(contentStart, closingStart - 1)
      : '';
  return {
    block: {
      type: 'code',
      isComplete: true,
      raw: input.slice(start, closingEnd),
      language,
      code,
    },
    end: closingEnd,
  };
}

/** Result of scanning the opening `<ui-component …>` tag. */
interface OpeningTagScan {
  name: string;
  /** Raw props attribute value, `undefined` while the attribute has not arrived. */
  propsRaw: string | undefined;
  /** `true` only when the attribute's closing quote was reached. */
  propsTerminated: boolean;
  selfClosing: boolean;
  /** `true` when the opening tag was fully parsed (`>` or `/>` seen). */
  closed: boolean;
  /** Index right after the opening tag (or `input.length` when truncated). */
  end: number;
}

/**
 * Quote-aware attribute scanner. `/` and `>` inside quoted values do not
 * terminate the tag, and `\` escapes the next character inside a value
 * (covers escaped quotes inside JSON payloads).
 */
function parseOpeningTag(input: string, start: number): OpeningTagScan {
  const scan: OpeningTagScan = {
    name: '',
    propsRaw: undefined,
    propsTerminated: false,
    selfClosing: false,
    closed: false,
    end: input.length,
  };

  let p = start + COMPONENT_TAG.length;
  while (p < input.length) {
    while (p < input.length && isSpace(input[p])) p += 1;
    if (p >= input.length) break;

    const ch = input[p];
    if (ch === '>') {
      scan.closed = true;
      p += 1;
      break;
    }
    if (ch === '/') {
      if (input[p + 1] === '>') {
        scan.selfClosing = true;
        scan.closed = true;
        p += 2;
        break;
      }
      p += 1; // stray '/' inside the tag
      continue;
    }

    // Attribute name.
    const nameStart = p;
    while (
      p < input.length &&
      !isSpace(input[p]) &&
      input[p] !== '=' &&
      input[p] !== '>' &&
      input[p] !== '/'
    ) {
      p += 1;
    }
    const attrName = input.slice(nameStart, p);

    while (p < input.length && isSpace(input[p])) p += 1;
    if (p >= input.length || input[p] !== '=') continue; // flag attr / next token
    p += 1; // '='
    while (p < input.length && isSpace(input[p])) p += 1;
    if (p >= input.length) break;

    const quote = input[p];
    if (quote === '"' || quote === "'") {
      p += 1;
      let value = '';
      let terminated = false;
      while (p < input.length) {
        const c = input[p];
        if (c === '\\' && p + 1 < input.length) {
          value += input[p + 1];
          p += 2;
          continue;
        }
        if (c === quote) {
          p += 1;
          terminated = true;
          break;
        }
        value += c;
        p += 1;
      }
      if (attrName === 'name') scan.name = value;
      else if (attrName === 'props') {
        scan.propsRaw = value;
        scan.propsTerminated = terminated;
      }
      if (!terminated) break; // EOF inside the quoted value
    } else {
      // Unquoted value: up to whitespace or '>'.
      const valueStart = p;
      while (
        p < input.length &&
        !isSpace(input[p]) &&
        input[p] !== '>' &&
        input[p] !== '/'
      ) {
        p += 1;
      }
      if (attrName === 'name') scan.name = input.slice(valueStart, p);
      else if (attrName === 'props') {
        scan.propsRaw = input.slice(valueStart, p);
        scan.propsTerminated = p < input.length;
      }
    }
  }

  // All exit paths leave p right after the tag (or at EOF when truncated).
  scan.end = p;
  return scan;
}

/** Scan one `<ui-component …>` tag starting at `start`. */
function scanComponentBlock(
  input: string,
  start: number,
): { block: DraftBlock; end: number } {
  const open = parseOpeningTag(input, start);
  let isComplete: boolean;
  let rawEnd: number;
  let children: string | undefined;

  if (open.selfClosing) {
    isComplete = true;
    rawEnd = open.end;
  } else if (open.closed) {
    const closeIndex = input.indexOf(CLOSING_TAG, open.end);
    if (closeIndex !== -1) {
      children = input.slice(open.end, closeIndex);
      rawEnd = closeIndex + CLOSING_TAG.length;
      isComplete = true;
    } else {
      // Opening tag done, children may still be streaming in.
      children = input.slice(open.end);
      rawEnd = input.length;
      isComplete = false;
    }
  } else {
    // Opening tag truncated mid-stream.
    isComplete = false;
    rawEnd = input.length;
  }

  let props: Record<string, any> = {};
  let isPropsValid = false;
  if (open.closed) {
    if (open.propsRaw === undefined) {
      // No props attribute at all — nothing to be invalid about.
      isPropsValid = true;
    } else if (open.propsTerminated) {
      try {
        const parsed: unknown = JSON.parse(open.propsRaw);
        if (
          parsed !== null &&
          typeof parsed === 'object' &&
          !Array.isArray(parsed)
        ) {
          props = parsed as Record<string, any>;
          isPropsValid = true;
        }
      } catch {
        // Malformed or unfinished JSON — props stay {} / invalid.
      }
    }
  }

  const block: Omit<ComponentBlock, 'id'> = {
    type: 'component',
    isComplete,
    raw: input.slice(start, rawEnd),
    name: open.name,
    props,
    isPropsValid,
  };
  if (children !== undefined) block.children = children;

  return { block, end: rawEnd };
}

/**
 * Stateless full-input parser.
 *
 * Takes the whole streamed text accumulated so far and returns the blocks it
 * currently consists of. Intended for declarative React usage:
 * `parseStream(buffer)` on every render.
 */
export function parseStream(input: string): StreamBlock[] {
  const blocks: DraftBlock[] = [];
  let cursor = 0;

  const flushText = (segment: string, stop: number): void => {
    const pieces = segment.split('\n\n');
    const trailing = pieces.pop() ?? '';
    for (const piece of pieces) {
      if (piece !== '') {
        blocks.push({ type: 'text', isComplete: true, raw: piece, content: piece });
      }
    }
    // The trailing piece is incomplete only when the input itself ran out.
    if (trailing !== '') {
      blocks.push({
        type: 'text',
        isComplete: stop < input.length,
        raw: trailing,
        content: trailing,
      });
    }
  };

  while (cursor < input.length) {
    if (input.startsWith(FENCE, cursor)) {
      const { block, end } = scanCodeBlock(input, cursor);
      blocks.push(block);
      cursor = end;
      continue;
    }
    if (
      input.startsWith(COMPONENT_TAG, cursor) &&
      isTagBoundary(input[cursor + COMPONENT_TAG.length])
    ) {
      const { block, end } = scanComponentBlock(input, cursor);
      blocks.push(block);
      cursor = end;
      continue;
    }

    const stop = findBlockStart(input, cursor);
    flushText(input.slice(cursor, stop), stop);
    cursor = stop;
  }

  return blocks.map((block, index): StreamBlock => ({
    ...block,
    id: `block-${index}`,
  }));
}

/**
 * Stateful wrapper around parseStream for imperative streams: feed chunks,
 * read accumulated blocks, finalize, reset for the next stream.
 */
export class StreamParser {
  private buffer = '';

  /** Feed the next chunk of the stream. */
  push(chunk: string): void {
    this.buffer += chunk;
  }

  /** Current blocks for everything pushed so far. */
  getBlocks(): StreamBlock[] {
    return parseStream(this.buffer);
  }

  /** Final blocks with every pending block forced to `isComplete: true`. */
  flush(): StreamBlock[] {
    return parseStream(this.buffer).map((block): StreamBlock => ({
      ...block,
      isComplete: true,
    }));
  }

  /** Reset the parser for a new stream. */
  reset(): void {
    this.buffer = '';
  }
}
