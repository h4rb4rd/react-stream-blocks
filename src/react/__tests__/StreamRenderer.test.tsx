import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, renderHook, screen } from '@testing-library/react';
import type { TextBlock } from '../../core/types';
import { StreamRenderer } from '../StreamRenderer';
import { useStreamBlocks } from '../useStreamBlocks';

// RTL auto-cleanup is only enabled with vitest globals — do it explicitly.
afterEach(cleanup);

describe('StreamRenderer — rendering', () => {
  it('renders text and code blocks with default renderers', () => {
    render(<StreamRenderer content={'Hello.\n\n```ts\nconst a = 1;\n```'} />);

    expect(screen.getByText('Hello.')).toBeTruthy();
    expect(screen.getByText('const a = 1;').tagName).toBe('CODE');
  });

  it('uses custom renderText and renderCode when provided', () => {
    const renderText = vi.fn(
      (block: TextBlock) => <p data-testid="t">{block.content}</p>,
    );
    const renderCode = vi.fn(() => <pre data-testid="c" />);

    render(
      <StreamRenderer
        content={'Hi.\n\n```js\nlet x;\n```'}
        renderText={renderText}
        renderCode={renderCode}
      />,
    );

    expect(screen.getByTestId('t').textContent).toBe('Hi.');
    expect(screen.getByTestId('c')).toBeTruthy();
    expect(renderText).toHaveBeenCalled();
    expect(renderCode).toHaveBeenCalled();
  });

  it('forwards parsed props and children to a matched component', () => {
    const Card = ({
      title,
      children,
    }: {
      title?: string;
      children?: ReactNode;
    }) => (
      <section>
        {title}:{children}
      </section>
    );

    render(
      <StreamRenderer
        content={
          '<ui-component name="Card" props=\'{"title":"T"}\'>Body</ui-component>'
        }
        components={{ Card }}
      />,
    );

    expect(screen.getByText('T:Body')).toBeTruthy();
  });
});

describe('StreamRenderer — fallback states', () => {
  it('renders the fallback while props JSON is incomplete, then swaps to the component', () => {
    const Badge = vi.fn(({ count }: { count?: number }) => (
      <b data-testid="badge">{count}</b>
    ));
    const renderFallback = vi.fn(
      (block: { name: string }) => <i data-testid="fallback">{block.name}</i>,
    );
    const truncated = '<ui-component name="Badge" props=\'{"count":';

    const view = render(
      <StreamRenderer
        content={truncated}
        components={{ Badge }}
        renderFallbackComponent={renderFallback}
      />,
    );

    expect(screen.getByTestId('fallback').textContent).toBe('Badge');
    expect(screen.queryByTestId('badge')).toBeNull();

    view.rerender(
      <StreamRenderer
        content={`${truncated}42}' />`}
        components={{ Badge }}
        renderFallbackComponent={renderFallback}
      />,
    );

    expect(screen.getByTestId('badge').textContent).toBe('42');
    expect(screen.queryByTestId('fallback')).toBeNull();
    expect(Badge).toHaveBeenCalledTimes(1);
  });

  it('falls back when the component name is not registered', () => {
    const renderFallback = (block: { name: string }) => (
      <i data-testid="fallback">{block.name}</i>
    );

    render(
      <StreamRenderer
        content={'<ui-component name="Ghost" props=\'{}\' />'}
        components={{}}
        renderFallbackComponent={renderFallback}
      />,
    );

    expect(screen.getByTestId('fallback').textContent).toBe('Ghost');
  });
});

describe('StreamRenderer — no unnecessary re-renders', () => {
  it('never re-renders a completed component while the text tail streams in', () => {
    const Card = vi.fn(({ title }: { title?: string }) => <b>{title}</b>);
    const renderText = vi.fn(
      (block: TextBlock) => <p>{block.content}</p>,
    );

    // 15 streaming steps: 5 pieces assemble the tag, then 10 text chunks.
    const tagPieces = [
      '<ui-component',
      ' name="Card"',
      ' props=\'{"title"',
      ':"Hi"}\'',
      ' />',
    ];

    let content = tagPieces[0];
    const view = render(
      <StreamRenderer
        content={content}
        components={{ Card }}
        renderText={renderText}
      />,
    );
    for (let i = 1; i < tagPieces.length; i += 1) {
      content += tagPieces[i];
      view.rerender(
        <StreamRenderer
          content={content}
          components={{ Card }}
          renderText={renderText}
        />,
      );
    }

    expect(screen.getByText('Hi')).toBeTruthy();
    expect(Card).toHaveBeenCalledTimes(1);

    // The critical guarantee: Card keeps its identity while the tail grows.
    for (let i = 1; i <= 10; i += 1) {
      content += ` tail-chunk-${i}`;
      view.rerender(
        <StreamRenderer
          content={content}
          components={{ Card }}
          renderText={renderText}
        />,
      );

      expect(Card).toHaveBeenCalledTimes(1);
      expect(renderText).toHaveBeenCalledTimes(i);
    }

    const lastTextBlock = renderText.mock.calls[9]?.[0];
    expect(lastTextBlock?.content.endsWith('tail-chunk-10')).toBe(true);
  });
});

describe('StreamRenderer — inline markdown', () => {
  it('renders bold, code and links in text blocks by default', () => {
    render(
      <StreamRenderer content={'**жирный** и `код` и [доки](https://react.dev)'} />,
    );

    expect(screen.getByText('жирный').tagName).toBe('STRONG');
    expect(screen.getByText('код').tagName).toBe('CODE');

    const link = screen.getByText('доки');
    expect(link.tagName).toBe('A');
    expect(link.getAttribute('href')).toBe('https://react.dev');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('degrades javascript: links to plain text', () => {
    render(<StreamRenderer content={'[клик](javascript:alert(1))'} />);

    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('[клик](javascript:alert(1))')).toBeTruthy();
  });

  it('renders raw text when enableInlineMarkdown={false}', () => {
    render(<StreamRenderer content={'**жирный**'} enableInlineMarkdown={false} />);

    expect(screen.queryByText('жирный')).toBeNull();
    expect(screen.getByText('**жирный**')).toBeTruthy();
  });

  it('auto-closes bold while it is still streaming in', () => {
    render(<StreamRenderer content={'Привет **ми'} />);

    expect(screen.queryByText('**ми')).toBeNull();
    expect(screen.getByText('ми').tagName).toBe('STRONG');
  });

  it('keeps a custom renderText authoritative over inline markdown', () => {
    const renderText = vi.fn(
      (block: TextBlock) => <p data-testid="raw">{block.content}</p>,
    );

    render(<StreamRenderer content={'**жирный**'} renderText={renderText} />);

    expect(screen.getByTestId('raw').textContent).toBe('**жирный**');
    expect(screen.queryByText('жирный')).toBeNull();
    expect(renderText).toHaveBeenCalled();
  });
});

describe('useStreamBlocks — reference stability', () => {
  const renderStableHook = (initial: { text: string; finished?: boolean }) =>
    renderHook(
      ({ text, finished }: { text: string; finished?: boolean }) =>
        useStreamBlocks(text, { isFinished: finished }),
      { initialProps: initial },
    );

  it('keeps completed block identities and finalizes on isFinished', () => {
    const view = renderStableHook({ text: 'Hello.', finished: false });

    const initial = view.result.current;
    expect(initial).toHaveLength(1);
    expect(initial[0]?.isComplete).toBe(false);

    view.rerender({ text: 'Hello.\n\nWorld', finished: false });
    const withWorld = view.result.current;
    expect(withWorld[0]?.isComplete).toBe(true);
    expect(withWorld[1]?.isComplete).toBe(false);

    view.rerender({ text: 'Hello.\n\nWorld grew', finished: false });
    expect(view.result.current[0]).toBe(withWorld[0]);
    expect(view.result.current[1]).not.toBe(withWorld[1]);

    view.rerender({ text: 'Hello.\n\nWorld grew', finished: true });
    expect(view.result.current[0]).toBe(withWorld[0]);
    expect(view.result.current[1]?.isComplete).toBe(true);

    // Flipping isFinished back must not leak the finalized block.
    view.rerender({ text: 'Hello.\n\nWorld grew', finished: false });
    expect(view.result.current[0]).toBe(withWorld[0]);
    expect(view.result.current[1]?.isComplete).toBe(false);
  });
});
