# react-stream-blocks

Zero-dependency parser for streaming LLM output with a thin React adapter.
Turns a raw token stream — paragraphs, fenced code blocks and custom
`<ui-component>` tags — into stable, memo-friendly React blocks (Generative UI).

- **`react-stream-blocks/core`** — pure TypeScript scanner, O(N), zero dependencies, React-free
- **`react-stream-blocks`** — the same parser plus `<StreamRenderer>` and `useStreamBlocks` (React ≥ 18 is the only peer dependency)

## Install

```bash
npm install react-stream-blocks
```

## Quick start

```tsx
import { StreamRenderer } from 'react-stream-blocks';

function ChatAnswer({ content, isFinished }: { content: string; isFinished: boolean }) {
  return (
    <StreamRenderer
      content={content}
      isFinished={isFinished}
      components={{
        MetricsCard: (props) => <MetricsCard {...props} />,
      }}
      renderFallbackComponent={(block) => <Skeleton name={block.name} />}
    />
  );
}
```

Feed `content` with the accumulated stream text on every chunk. Completed
blocks keep their object identity across renders, so a `<Card />` that was
built early in the stream never re-renders while the text tail is still
printing.

## `useStreamBlocks`

```tsx
const blocks = useStreamBlocks(content, { isFinished });
```

- Returns `StreamBlock[]`; completed blocks are reference-stable across renders (cached by `id`, validated by `raw`).
- `options.isFinished: true` finalizes every block with `isComplete: true`.

## `<StreamRenderer />` props

| Prop | Type | Description |
| ---- | ---- | ---- |
| `content` | `string` | Current accumulated stream text |
| `isFinished?` | `boolean` | Finalize all blocks (`isComplete: true`) |
| `components?` | `Record<string, ComponentType<any>>` | `<ui-component name="…">` → React component |
| `renderText?` | `(block: TextBlock) => ReactNode` | Custom text renderer |
| `renderCode?` | `(block: CodeBlock) => ReactNode` | Custom code renderer |
| `renderFallbackComponent?` | `(block: ComponentBlock) => ReactNode` | Shown while `isPropsValid === false` or the component name is not registered |
| `enableInlineMarkdown?` | `boolean` | Parse `**bold**`, `*italic*`, `` `code` `` and safe links (`http(s)`, `mailto:`, `/`) in text blocks; unsafe protocols degrade to plain text; unclosed markers auto-close while streaming. Default: `true` |

## Core API — `react-stream-blocks/core`

| Export | Description |
| ---- | ---- |
| `parseStream(input: string): StreamBlock[]` | Stateless full-input parse |
| `new StreamParser()` | Imperative wrapper: `push(chunk)` / `getBlocks()` / `flush()` / `reset()` |
| `StreamBlock` | `TextBlock \| CodeBlock \| ComponentBlock` |

Every block carries `id` (deterministic: `block-0`, `block-1`, …),
`isComplete` and `raw` (verbatim source, useful for diffing/reconciliation):

```ts
type StreamBlock =
  | { type: 'text'; content: string; ... }
  | { type: 'code'; language: string; code: string; ... }
  | { type: 'component'; name: string; props: Record<string, any>; children?: string; isPropsValid: boolean; ... };
```

### Streaming resilience contract

Unterminated fences, tags cut mid-name and unfinished JSON never throw:

- an unclosed code fence → `CodeBlock` with `isComplete: false`;
- a truncated `<ui-component …` → `ComponentBlock` with what was extracted so far, `isPropsValid: false`;
- valid JSON + a paired tag without its closing `</ui-component>` → `isPropsValid: true`, `isComplete: false` (live preview);
- `<ui-component>` tags inside fenced code blocks are inert text.

## Architecture

```
stream text ──► parseStream — linear O(N) cursor scanner, zero deps
                  ├─ text            → paragraphs split by "\n\n"
                  ├─ ``` lang … ```  → fenced code (tags inside are inert)
                  └─ <ui-component>  → quote-aware attrs, safe JSON.parse props
                        ▼
                  StreamBlock[] ──► useStreamBlocks — id + raw cache → stable refs
                                        ▼
                            <StreamRenderer> — one memo boundary per block
```

## Playground

```bash
cd playground
npm install
npm run dev   # → http://localhost:5173
```

The playground aliases `react-stream-blocks` to `../src/index.ts`, so edits
to the library apply without rebuilding the package. It includes a streaming
simulator with speed/chunk-size controls and `Renders: N` badges inside the
widgets — visual proof that completed blocks stay frozen while the tail prints.

## License

MIT
