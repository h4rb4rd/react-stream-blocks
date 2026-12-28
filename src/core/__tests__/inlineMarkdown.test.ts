import { describe, expect, it } from 'vitest';
import { parseInlineMarkdown } from '../inlineMarkdown';
import type { InlineNode } from '../inlineMarkdown';

describe('parseInlineMarkdown — plain text', () => {
  it('returns a single text node when there is no markup', () => {
    expect(parseInlineMarkdown('Просто текст без разметки.')).toEqual([
      { type: 'text', content: 'Просто текст без разметки.' },
    ]);
  });

  it('returns [] for empty input', () => {
    expect(parseInlineMarkdown('')).toEqual([]);
  });
});

describe('parseInlineMarkdown — emphasis and code', () => {
  it('parses **bold**', () => {
    expect(parseInlineMarkdown('Привет **мир**!')).toEqual([
      { type: 'text', content: 'Привет ' },
      { type: 'bold', content: 'мир' },
      { type: 'text', content: '!' },
    ]);
  });

  it('parses *italic*', () => {
    expect(parseInlineMarkdown('смотри *это* сейчас')).toEqual([
      { type: 'text', content: 'смотри ' },
      { type: 'italic', content: 'это' },
      { type: 'text', content: ' сейчас' },
    ]);
  });

  it('parses `inline code` without parsing markup inside', () => {
    expect(parseInlineMarkdown('запусти `npm install` быстренько')).toEqual([
      { type: 'text', content: 'запусти ' },
      { type: 'code', content: 'npm install' },
      { type: 'text', content: ' быстренько' },
    ]);
    expect(parseInlineMarkdown('`**не жирный**`')).toEqual([
      { type: 'code', content: '**не жирный**' },
    ]);
  });

  it('does not italicize a lone asterisk between words', () => {
    expect(parseInlineMarkdown('2 * 3 = 6')).toEqual([
      { type: 'text', content: '2 * 3 = 6' },
    ]);
  });

  it('parses all token kinds in one string', () => {
    expect(
      parseInlineMarkdown('**a** `b` [c](https://d.e) *f*'),
    ).toEqual([
      { type: 'bold', content: 'a' },
      { type: 'text', content: ' ' },
      { type: 'code', content: 'b' },
      { type: 'text', content: ' ' },
      { type: 'link', content: 'c', href: 'https://d.e' },
      { type: 'text', content: ' ' },
      { type: 'italic', content: 'f' },
    ]);
  });
});

describe('parseInlineMarkdown — links', () => {
  it('parses https links', () => {
    expect(parseInlineMarkdown('[доки](https://example.com)')).toEqual([
      { type: 'link', content: 'доки', href: 'https://example.com' },
    ]);
  });

  it('parses root-relative and mailto links', () => {
    expect(parseInlineMarkdown('[на главную](/dashboard)')).toEqual([
      { type: 'link', content: 'на главную', href: '/dashboard' },
    ]);
    expect(parseInlineMarkdown('[напиши мне](mailto:hi@example.com)')).toEqual([
      { type: 'link', content: 'напиши мне', href: 'mailto:hi@example.com' },
    ]);
  });

  it('keeps a link in the middle of a sentence', () => {
    expect(parseInlineMarkdown('см. [доки](https://x.y) дальше')).toEqual([
      { type: 'text', content: 'см. ' },
      { type: 'link', content: 'доки', href: 'https://x.y' },
      { type: 'text', content: ' дальше' },
    ]);
  });
});

describe('parseInlineMarkdown — XSS protection', () => {
  it('renders javascript: links as plain text', () => {
    expect(parseInlineMarkdown('[клик](javascript:alert(1))')).toEqual([
      { type: 'text', content: '[клик](javascript:alert(1))' },
    ]);
  });

  it('is case-insensitive about unsafe protocols', () => {
    expect(parseInlineMarkdown('[x](JavaScript:alert(1))')).toEqual([
      { type: 'text', content: '[x](JavaScript:alert(1))' },
    ]);
  });

  it('blocks data: URIs as well', () => {
    expect(parseInlineMarkdown('[x](data:text/html,evil)')).toEqual([
      { type: 'text', content: '[x](data:text/html,evil)' },
    ]);
  });
});

describe('parseInlineMarkdown — streaming auto-close', () => {
  it('auto-closes an unclosed ** at the end of the string', () => {
    expect(parseInlineMarkdown('Привет **ми')).toEqual([
      { type: 'text', content: 'Привет ' },
      { type: 'bold', content: 'ми' },
    ]);
  });

  it('hides dangling ** when nothing follows yet', () => {
    expect(parseInlineMarkdown('Привет **')).toEqual([
      { type: 'text', content: 'Привет ' },
    ]);
  });

  it('auto-closes an unclosed * at the end of the string', () => {
    expect(parseInlineMarkdown('это *важн')).toEqual([
      { type: 'text', content: 'это ' },
      { type: 'italic', content: 'важн' },
    ]);
  });

  it('auto-closes an unclosed backtick', () => {
    expect(parseInlineMarkdown('запусти `npm ')).toEqual([
      { type: 'text', content: 'запусти ' },
      { type: 'code', content: 'npm ' },
    ]);
  });

  it('hides a dangling backtick when nothing follows yet', () => {
    expect(parseInlineMarkdown('готово `')).toEqual([
      { type: 'text', content: 'готово ' },
    ]);
  });

  it('keeps a marker as text when it is followed by whitespace', () => {
    expect(parseInlineMarkdown('умножение 2 ** 3 работает')).toEqual([
      { type: 'text', content: 'умножение 2 ** 3 работает' },
    ]);
  });
});

describe('parseInlineMarkdown — fuzzing (char-by-char streaming)', () => {
  const FULL =
    'Привет **мир** и `инлайн-код`, вот [ссылка](https://example.com/a?b=1) — ' +
    'а это *курсив*, который всегда **обрывается';

  it('never throws on any prefix and never emits empty nodes', () => {
    for (let end = 1; end <= FULL.length; end += 1) {
      const prefix = FULL.slice(0, end);
      let nodes: InlineNode[];
      try {
        nodes = parseInlineMarkdown(prefix);
      } catch (error) {
        throw new Error(
          `parseInlineMarkdown threw on a prefix of length ${end}: ${JSON.stringify(
            prefix,
          )}\n${String(error)}`,
        );
      }
      for (const node of nodes) {
        expect(node.content, `prefix of length ${end}, ${node.type}`).not.toBe('');
      }
    }
  });

  it('final prefix equals the full-string parse', () => {
    let last: InlineNode[] = [];
    for (let end = 1; end <= FULL.length; end += 1) {
      last = parseInlineMarkdown(FULL.slice(0, end));
    }

    expect(last).toEqual(parseInlineMarkdown(FULL));
    expect(last.some((node) => node.type === 'bold')).toBe(true);
    expect(last.some((node) => node.type === 'italic')).toBe(true);
    expect(last.some((node) => node.type === 'code')).toBe(true);
    expect(last.some((node) => node.type === 'link')).toBe(true);
  });
});
