// React entry point: hooks, components and the core parser re-exported
// for convenience. The React-free surface lives at
// `react-stream-blocks/core`.

export { StreamRenderer } from './react/StreamRenderer';
export type { StreamRendererProps } from './react/StreamRenderer';
export { useStreamBlocks } from './react/useStreamBlocks';
export type { UseStreamBlocksOptions } from './react/useStreamBlocks';

export { parseStream, StreamParser } from './core/parser';
export { parseInlineMarkdown } from './core/inlineMarkdown';
export type {
  BaseBlock,
  BlockType,
  CodeBlock,
  ComponentBlock,
  StreamBlock,
  TextBlock,
} from './core/types';
export type { InlineNode, InlineNodeType } from './core/inlineMarkdown';
