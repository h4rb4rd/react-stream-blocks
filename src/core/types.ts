/**
 * Core domain types of the streaming block parser.
 * Pure TypeScript — no React, no runtime dependencies.
 */

/** Discriminant of the StreamBlock union. */
export type BlockType = 'text' | 'code' | 'component';

/** Fields shared by every block produced by the parser. */
export interface BaseBlock {
  /** Stable deterministic identifier: `block-0`, `block-1`, … in stream order. */
  id: string;
  /** Block discriminant. */
  type: BlockType;
  /**
   * `true` when the block is structurally finished in the current input:
   * paragraph terminated by `\n\n`, code block with its closing fence,
   * component tag fully closed (`/>` or `</ui-component>`).
   */
  isComplete: boolean;
  /** Verbatim source text the block was parsed from (for diffing/reconciliation). */
  raw: string;
}

/** Plain paragraph of text. */
export interface TextBlock extends BaseBlock {
  type: 'text';
  /** Paragraph text with the `\n\n` separators stripped. */
  content: string;
}

/** Fenced code block (```lang … ```). */
export interface CodeBlock extends BaseBlock {
  type: 'code';
  /** First token of the fence info string; `''` while unlabeled. */
  language: string;
  /** Code between the fence lines, inner newlines preserved. */
  code: string;
}

/** `<ui-component … />` tag with possibly partial/invalid props. */
export interface ComponentBlock extends BaseBlock {
  type: 'component';
  /** Value of the `name` attribute; `''` while it has not arrived yet. */
  name: string;
  /** Parsed props object; `{}` while props are missing or invalid. */
  props: Record<string, any>;
  /** Inner text of a paired tag; absent for self-closing tags. */
  children?: string;
  /** `true` only when a props attribute was present and its JSON parsed. */
  isPropsValid: boolean;
}

/** Any block the parser can emit. */
export type StreamBlock = TextBlock | CodeBlock | ComponentBlock;
