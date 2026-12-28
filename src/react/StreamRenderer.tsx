import { Fragment, memo } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { parseInlineMarkdown } from '../core/inlineMarkdown';
import type { InlineNode } from '../core/inlineMarkdown';
import type {
  CodeBlock,
  ComponentBlock,
  StreamBlock,
  TextBlock,
} from '../core/types';
import { useStreamBlocks } from './useStreamBlocks';

export interface StreamRendererProps {
  /** Current accumulated stream text. */
  content: string;
  /** `true` when the stream is over: every block is finalized as complete. */
  isFinished?: boolean;
  /** Mapping from `<ui-component name="…">` to a React component. */
  components?: Record<string, ComponentType<any>>;
  /** Custom renderer for text blocks. */
  renderText?: (block: TextBlock) => ReactNode;
  /** Custom renderer for code blocks. */
  renderCode?: (block: CodeBlock) => ReactNode;
  /** Renderer for components that are invalid or not registered. */
  renderFallbackComponent?: (block: ComponentBlock) => ReactNode;
  /**
   * Parse inline markdown (`**bold**`, `*italic*`, `` `code` `` and safe
   * `[text](url)` links) in the default text renderer. Unsafe protocols
   * (e.g. `javascript:`) degrade to plain text. Default: `true`.
   */
  enableInlineMarkdown?: boolean;
}

interface StreamBlockViewProps {
  block: StreamBlock;
  components?: Record<string, ComponentType<any>>;
  renderText?: (block: TextBlock) => ReactNode;
  renderCode?: (block: CodeBlock) => ReactNode;
  renderFallbackComponent?: (block: ComponentBlock) => ReactNode;
}

function isComponentsMapEqual(
  a: StreamBlockViewProps['components'],
  b: StreamBlockViewProps['components'],
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  return aKeys.every((key) => a[key] === b[key]);
}

/**
 * A block view may only re-render when its `block` object identity changed
 * (guaranteed by useStreamBlocks) or when one of the custom render props
 * changed identity. The `components` map is compared entry-wise, so callers
 * may pass inline object literals without killing memoization.
 */
function areStreamBlockViewPropsEqual(
  prev: StreamBlockViewProps,
  next: StreamBlockViewProps,
): boolean {
  return (
    prev.block === next.block &&
    prev.renderText === next.renderText &&
    prev.renderCode === next.renderCode &&
    prev.renderFallbackComponent === next.renderFallbackComponent &&
    isComponentsMapEqual(prev.components, next.components)
  );
}

/** Inline markdown → React nodes (`<strong>`, `<em>`, `<code>`, safe `<a>`). */
function renderInlineNodes(nodes: InlineNode[]): ReactNode[] {
  return nodes.map((node, index) => {
    switch (node.type) {
      case 'text':
        return <Fragment key={index}>{node.content}</Fragment>;
      case 'bold':
        return <strong key={index}>{node.content}</strong>;
      case 'italic':
        return <em key={index}>{node.content}</em>;
      case 'code':
        return <code key={index}>{node.content}</code>;
      case 'link':
        return (
          <a key={index} href={node.href} target="_blank" rel="noopener noreferrer">
            {node.content}
          </a>
        );
    }
  });
}

/** Default text renderer with inline markdown (module-level: stable ref for memo). */
const renderInlineText = (block: TextBlock) => (
  <div className="stream-block stream-block--text">
    {renderInlineNodes(parseInlineMarkdown(block.content))}
  </div>
);

/** Plain text renderer used when inline markdown is disabled. */
const renderPlainText = (block: TextBlock) => (
  <div className="stream-block stream-block--text">{block.content}</div>
);

const StreamBlockView = memo(
  function StreamBlockView({
    block,
    components,
    renderText,
    renderCode,
    renderFallbackComponent,
  }: StreamBlockViewProps) {
    switch (block.type) {
      case 'text':
        if (renderText) return <>{renderText(block)}</>;
        return (
          <div className="stream-block stream-block--text">{block.content}</div>
        );
      case 'code':
        if (renderCode) return <>{renderCode(block)}</>;
        return (
          <pre className="stream-block stream-block--code">
            <code>{block.code}</code>
          </pre>
        );
      case 'component': {
        const Custom = components?.[block.name];
        if (Custom && block.isPropsValid) {
          return <Custom {...block.props}>{block.children}</Custom>;
        }
        if (renderFallbackComponent) {
          return <>{renderFallbackComponent(block)}</>;
        }
        return (
          <div
            className="stream-block stream-block--component"
            data-component={block.name}
            data-complete={block.isComplete}
          >
            {block.children}
          </div>
        );
      }
    }
  },
  areStreamBlockViewPropsEqual,
);

/**
 * Renders the parsed blocks of a stream. Every block sits behind a memo
 * boundary, so appending tokens to the stream tail never re-renders the
 * completed blocks in front of it.
 */
export function StreamRenderer({
  content,
  isFinished,
  components,
  renderText,
  renderCode,
  renderFallbackComponent,
  enableInlineMarkdown = true,
}: StreamRendererProps) {
  const blocks = useStreamBlocks(content, { isFinished });

  // A custom renderText always wins; otherwise inline markdown (default)
  // or plain text rendering is used.
  const effectiveRenderText =
    renderText ?? (enableInlineMarkdown ? renderInlineText : renderPlainText);

  return (
    <div className="stream-blocks">
      {blocks.map((block) => (
        <StreamBlockView
          key={block.id}
          block={block}
          components={components}
          renderText={effectiveRenderText}
          renderCode={renderCode}
          renderFallbackComponent={renderFallbackComponent}
        />
      ))}
    </div>
  );
}
