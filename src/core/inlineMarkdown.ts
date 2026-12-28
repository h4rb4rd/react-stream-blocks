/**
 * Inline markdown tokenizer for text blocks.
 *
 * Pure TypeScript, zero dependencies, linear single pass with a cursor —
 * same style as the block scanner in parser.ts.
 *
 * Streaming feature: an unclosed `**`, `*` or `` ` `` at the end of the
 * input is treated as opened formatting that runs to the end of the string
 * ("Привет **ми" → bold "ми"), so raw markers never flash in the UI. If
 * nothing follows the marker yet ("Привет **"), the dangling marker is
 * hidden instead of rendering an empty tag.
 */

export type InlineNodeType = 'text' | 'bold' | 'italic' | 'code' | 'link';

export interface TextInlineNode {
  type: 'text';
  content: string;
}

export interface BoldInlineNode {
  type: 'bold';
  content: string;
}

export interface ItalicInlineNode {
  type: 'italic';
  content: string;
}

export interface CodeInlineNode {
  type: 'code';
  content: string;
}

export interface LinkInlineNode {
  type: 'link';
  content: string;
  /** Sanitized href — only http(s), mailto and root-relative are allowed. */
  href: string;
}

export type InlineNode =
  | TextInlineNode
  | BoldInlineNode
  | ItalicInlineNode
  | CodeInlineNode
  | LinkInlineNode;

/** Safe URL schemes for links; anything else degrades to plain text (XSS guard). */
const SAFE_HREF = /^(https?:\/\/|mailto:|\/)/i;

function isWhitespace(ch: string): boolean {
  return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r';
}

function isSafeHref(href: string): boolean {
  return SAFE_HREF.test(href);
}

/**
 * Parses inline markdown: `**bold**`, `*italic*`, `` `code` `` and
 * `[text](url)` links. Unsafe links (e.g. `javascript:`) stay plain text.
 */
export function parseInlineMarkdown(text: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let plain = '';
  let i = 0;

  const flushPlain = () => {
    if (plain !== '') {
      nodes.push({ type: 'text', content: plain });
      plain = '';
    }
  };

  while (i < text.length) {
    const ch = text[i];

    // `code` — no nested parsing inside.
    if (ch === '`') {
      const next = text[i + 1];
      if (next === undefined) {
        i = text.length; // dangling backtick at EOF — hide it
        continue;
      }
      if (isWhitespace(next)) {
        plain += ch;
        i += 1;
        continue;
      }
      const close = text.indexOf('`', i + 1);
      if (close === i + 1) {
        plain += ch; // empty code span — keep the marker as text
        i += 1;
        continue;
      }
      flushPlain();
      if (close === -1) {
        // Streaming auto-close: backtick opened, content runs to the end.
        nodes.push({ type: 'code', content: text.slice(i + 1) });
        i = text.length;
      } else {
        nodes.push({ type: 'code', content: text.slice(i + 1, close) });
        i = close + 1;
      }
      continue;
    }

    // **bold** / *italic*
    if (ch === '*') {
      const isBold = text[i + 1] === '*';
      const markerLen = isBold ? 2 : 1;
      const after = text[i + markerLen];

      if (after === undefined) {
        i = text.length; // dangling ** / * at EOF — hide them
        continue;
      }
      if (isWhitespace(after)) {
        plain += text.slice(i, i + markerLen);
        i += markerLen;
        continue;
      }

      const marker = isBold ? '**' : '*';
      const close = text.indexOf(marker, i + markerLen);
      if (close === i + markerLen) {
        plain += marker; // empty span — keep the markers as text
        i += markerLen;
        continue;
      }
      flushPlain();
      const content = close === -1
        ? text.slice(i + markerLen) // streaming auto-close to end of string
        : text.slice(i + markerLen, close);
      nodes.push(isBold ? { type: 'bold', content } : { type: 'italic', content });
      i = close === -1 ? text.length : close + markerLen;
      continue;
    }

    // [text](url) — rendered only when fully closed and the href is safe.
    if (ch === '[') {
      const textEnd = text.indexOf('](', i + 1);
      const hrefStart = textEnd === -1 ? -1 : textEnd + 2;
      const hrefEnd = hrefStart === -1 ? -1 : text.indexOf(')', hrefStart);
      if (textEnd === -1 || hrefEnd === -1) {
        plain += ch;
        i += 1;
        continue;
      }

      const inner = text.slice(i + 1, textEnd);
      const href = text.slice(hrefStart, hrefEnd).trim();
      if (inner === '' || !isSafeHref(href)) {
        // Unsafe protocol (javascript:, data:, …) or empty text —
        // degrade the whole construct to plain text.
        plain += text.slice(i, hrefEnd + 1);
        i = hrefEnd + 1;
        continue;
      }
      flushPlain();
      nodes.push({ type: 'link', content: inner, href });
      i = hrefEnd + 1;
      continue;
    }

    plain += ch;
    i += 1;
  }

  flushPlain();
  return nodes;
}
