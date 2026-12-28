import { describe, expect, it } from 'vitest';
import { parseStream } from '../parser';
import type { StreamBlock } from '../types';

describe('parseStream — paragraphs', () => {
  it('splits plain text into paragraphs; only the last stays incomplete without a trailing separator', () => {
    const blocks = parseStream('First paragraph.\n\nSecond paragraph.');

    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toEqual({
      id: 'block-0',
      type: 'text',
      isComplete: true,
      raw: 'First paragraph.',
      content: 'First paragraph.',
    });
    expect(blocks[1]).toEqual({
      id: 'block-1',
      type: 'text',
      isComplete: false,
      raw: 'Second paragraph.',
      content: 'Second paragraph.',
    });
  });

  it('marks the last paragraph complete when the input ends with a separator', () => {
    const blocks = parseStream('A\n\nB\n\n');

    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toMatchObject({ type: 'text', content: 'A', isComplete: true });
    expect(blocks[1]).toMatchObject({ type: 'text', content: 'B', isComplete: true });
  });

  it('ignores empty paragraphs and returns [] for empty input', () => {
    expect(parseStream('\n\n\n\nOnly one.\n\n\n\n')).toEqual([
      {
        id: 'block-0',
        type: 'text',
        isComplete: true,
        raw: 'Only one.',
        content: 'Only one.',
      },
    ]);
    expect(parseStream('')).toEqual([]);
  });

  it('assigns deterministic ids in output order', () => {
    const blocks = parseStream('One.\n\nTwo.\n\nThree.');

    expect(blocks.map((block) => block.id)).toEqual([
      'block-0',
      'block-1',
      'block-2',
    ]);
  });
});

describe('parseStream — code blocks', () => {
  it('parses a closed code block with a language', () => {
    const blocks = parseStream('```ts\nconst a = 1;\n```');

    expect(blocks).toEqual([
      {
        id: 'block-0',
        type: 'code',
        isComplete: true,
        raw: '```ts\nconst a = 1;\n```',
        language: 'ts',
        code: 'const a = 1;',
      },
    ]);
  });

  it('preserves inner newlines of a multi-line code block', () => {
    const blocks = parseStream('```ts\nconst a = 1;\nconst b = a + 1;\n```');

    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toEqual({
      id: 'block-0',
      type: 'code',
      isComplete: true,
      raw: '```ts\nconst a = 1;\nconst b = a + 1;\n```',
      language: 'ts',
      code: 'const a = 1;\nconst b = a + 1;',
    });
  });

  it('returns an incomplete code block while the closing fence has not arrived', () => {
    const blocks = parseStream('```ts\nconst a = 1;');

    expect(blocks).toEqual([
      {
        id: 'block-0',
        type: 'code',
        isComplete: false,
        raw: '```ts\nconst a = 1;',
        language: 'ts',
        code: 'const a = 1;',
      },
    ]);
  });

  it('keeps an empty language for an unlabeled fence', () => {
    const blocks = parseStream('```\nplain code');

    expect(blocks).toEqual([
      {
        id: 'block-0',
        type: 'code',
        isComplete: false,
        raw: '```\nplain code',
        language: '',
        code: 'plain code',
      },
    ]);
  });

  it('does not parse ui-component tags or paragraph separators inside a closed code block', () => {
    const inner = '<ui-component name="Fake" props=\'{"a":1}\' />';
    const input = '```html\n' + inner + '\n\nnot a paragraph\n```';
    const blocks = parseStream(input);

    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toEqual({
      id: 'block-0',
      type: 'code',
      isComplete: true,
      raw: input,
      language: 'html',
      code: inner + '\n\nnot a paragraph',
    });
  });

  it('keeps ui-component-like text as code while the fence is still open', () => {
    const input = '```html\n<ui-component name="Ch';
    const blocks = parseStream(input);

    expect(blocks).toEqual([
      {
        id: 'block-0',
        type: 'code',
        isComplete: false,
        raw: input,
        language: 'html',
        code: '<ui-component name="Ch',
      },
    ]);
  });
});

describe('parseStream — components', () => {
  it('parses a self-closing component with valid JSON props', () => {
    const input = '<ui-component name="Chart" props=\'{"data":[1,2]}\' />';
    const blocks = parseStream(input);

    expect(blocks).toEqual([
      {
        id: 'block-0',
        type: 'component',
        isComplete: true,
        raw: input,
        name: 'Chart',
        props: { data: [1, 2] },
        isPropsValid: true,
      },
    ]);
  });

  it('parses a paired component with children and valid JSON props', () => {
    const input =
      '<ui-component name="Alert" props=\'{"type":"warn"}\'>Текст внутри</ui-component>';
    const blocks = parseStream(input);

    expect(blocks).toEqual([
      {
        id: 'block-0',
        type: 'component',
        isComplete: true,
        raw: input,
        name: 'Alert',
        props: { type: 'warn' },
        children: 'Текст внутри',
        isPropsValid: true,
      },
    ]);
  });

  it('keeps props valid but the block incomplete while </ui-component> has not arrived', () => {
    const input = '<ui-component name="Alert" props=\'{"type":"warn"}\'>Текст';
    const blocks = parseStream(input);

    expect(blocks).toEqual([
      {
        id: 'block-0',
        type: 'component',
        isComplete: false,
        raw: input,
        name: 'Alert',
        props: { type: 'warn' },
        children: 'Текст',
        isPropsValid: true,
      },
    ]);
  });

  it('returns partial data for a tag truncated mid-name', () => {
    const input = '<ui-component name="Ch';
    const blocks = parseStream(input);

    expect(blocks).toEqual([
      {
        id: 'block-0',
        type: 'component',
        isComplete: false,
        raw: input,
        name: 'Ch',
        props: {},
        isPropsValid: false,
      },
    ]);
  });

  it('handles a bare <ui-component opener with no attributes yet', () => {
    const blocks = parseStream('<ui-component');

    expect(blocks).toEqual([
      {
        id: 'block-0',
        type: 'component',
        isComplete: false,
        raw: '<ui-component',
        name: '',
        props: {},
        isPropsValid: false,
      },
    ]);
  });

  it('marks props invalid for a not-yet-finished JSON payload', () => {
    const input = '<ui-component name="Chart" props=\'{"data":[1,2';
    const blocks = parseStream(input);

    expect(blocks).toEqual([
      {
        id: 'block-0',
        type: 'component',
        isComplete: false,
        raw: input,
        name: 'Chart',
        props: {},
        isPropsValid: false,
      },
    ]);
  });

  it('marks props invalid for malformed JSON but keeps a closed tag structurally complete', () => {
    const input = '<ui-component name="Chart" props=\'{oops}\' />';
    const blocks = parseStream(input);

    expect(blocks).toEqual([
      {
        id: 'block-0',
        type: 'component',
        isComplete: true,
        raw: input,
        name: 'Chart',
        props: {},
        isPropsValid: false,
      },
    ]);
  });

  it('treats a missing props attribute as valid empty props', () => {
    const input = '<ui-component name="Spinner" />';
    const blocks = parseStream(input);

    expect(blocks).toEqual([
      {
        id: 'block-0',
        type: 'component',
        isComplete: true,
        raw: input,
        name: 'Spinner',
        props: {},
        isPropsValid: true,
      },
    ]);
  });
});

describe('parseStream — mixed streams', () => {
  it('interleaves paragraphs, components and code in stream order', () => {
    const input = [
      'Intro.',
      '<ui-component name="A" props=\'{}\' />',
      '```js\nlet x;\n```',
      'Outro.',
    ].join('\n\n');
    const blocks = parseStream(input);

    expect(blocks.map((block) => block.type)).toEqual([
      'text',
      'component',
      'code',
      'text',
    ]);
    expect(blocks[0]).toMatchObject({
      type: 'text',
      content: 'Intro.',
      isComplete: true,
    });
    expect(blocks[1]).toMatchObject({
      type: 'component',
      name: 'A',
      props: {},
      isPropsValid: true,
      isComplete: true,
    });
    expect(blocks[2]).toMatchObject({
      type: 'code',
      language: 'js',
      code: 'let x;',
      isComplete: true,
    });
    expect(blocks[3]).toMatchObject({
      type: 'text',
      content: 'Outro.',
      isComplete: false,
    });
  });
});

describe('parseStream — fuzzing (char-by-char streaming)', () => {
  const FULL = [
    'Intro paragraph.',
    '```ts\nconst a = 1;\nconst b = a + 1;\n```',
    '<ui-component name="Alert" props=\'{"type":"warn"}\'>Watch out!</ui-component>',
    '<ui-component name="Chart" props=\'{"data":[1,2,3]}\' />',
    'Final paragraph.',
  ].join('\n\n');

  it('never throws on any prefix of the stream and keeps ids deterministic', () => {
    for (let end = 1; end <= FULL.length; end += 1) {
      const prefix = FULL.slice(0, end);
      let blocks: StreamBlock[];
      try {
        blocks = parseStream(prefix);
      } catch (error) {
        throw new Error(
          `parseStream threw on a prefix of length ${end}: ${JSON.stringify(
            prefix,
          )}\n${String(error)}`,
        );
      }
      blocks.forEach((block, index) => {
        expect(block.id, `prefix of length ${end}`).toBe(`block-${index}`);
      });
    }
  });

  it('returns for the final prefix exactly what a full-string parse returns', () => {
    let last: StreamBlock[] = [];
    for (let end = 1; end <= FULL.length; end += 1) {
      last = parseStream(FULL.slice(0, end));
    }

    expect(last).toEqual(parseStream(FULL));
    expect(last.map((block) => block.type)).toEqual([
      'text',
      'code',
      'component',
      'component',
      'text',
    ]);
  });
});
