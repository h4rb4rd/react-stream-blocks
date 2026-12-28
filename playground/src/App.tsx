import { useEffect, useState } from 'react';
import type { CodeBlock, ComponentBlock } from 'react-stream-blocks';
import { StreamRenderer } from 'react-stream-blocks';
import { Callout } from './components/Callout';
import { MetricsCard } from './components/MetricsCard';
import { WeatherWidget } from './components/WeatherWidget';
import { DEMO_RESPONSE } from './demo';

type Status = 'idle' | 'streaming' | 'paused' | 'done';

const STATUS_LABEL: Record<Status, string> = {
  idle: 'Ready to stream',
  streaming: 'Streaming…',
  paused: 'Paused',
  done: 'Stream finished',
};

const components = { MetricsCard, WeatherWidget, Callout };

// No custom renderText on purpose: the built-in default renderer shows off
// the inline-markdown feature (**bold**, `code`, safe links).

const renderCode = (block: CodeBlock) => (
  <div className="code-block">
    <span className="code-block__lang">{block.language || 'text'}</span>
    <pre>
      <code>{block.code}</code>
    </pre>
  </div>
);

const renderFallback = (block: ComponentBlock) => (
  <div className="skeleton" data-component={block.name}>
    <span className="skeleton__dot" />
    <span>Loading widget data…</span>
    <code className="skeleton__name">{block.name}</code>
  </div>
);

export function App() {
  const [content, setContent] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [speed, setSpeed] = useState(30);
  const [chunkSize, setChunkSize] = useState(3);

  useEffect(() => {
    if (status !== 'streaming') return;

    const timer = window.setInterval(() => {
      setContent((prev) =>
        DEMO_RESPONSE.slice(0, Math.min(DEMO_RESPONSE.length, prev.length + chunkSize)),
      );
    }, speed);

    return () => window.clearInterval(timer);
  }, [status, speed, chunkSize]);

  useEffect(() => {
    if (status === 'streaming' && content.length >= DEMO_RESPONSE.length) {
      setStatus('done');
    }
  }, [content, status]);

  const start = () => {
    setContent('');
    setStatus('streaming');
  };
  const togglePause = () =>
    setStatus((current) =>
      current === 'streaming' ? 'paused' : current === 'paused' ? 'streaming' : current,
    );
  const reset = () => {
    setContent('');
    setStatus('idle');
  };
  const finish = () => {
    setContent(DEMO_RESPONSE);
    setStatus('done');
  };

  const progress = Math.round((content.length / DEMO_RESPONSE.length) * 100);

  return (
    <div className="page">
      <header className="header">
        <div>
          <h1 className="header__title">
            react-stream-blocks <span className="header__hint">playground</span>
          </h1>
          <p className="header__subtitle">
            A streaming parser for LLM responses with a React adapter:
            completed blocks never re-render while the tail keeps printing.
          </p>
        </div>
        <span className={`chip chip--${status}`}>{STATUS_LABEL[status]}</span>
      </header>

      <section className="controls">
        <div className="controls__buttons">
          <button
            type="button"
            className="btn btn--primary"
            onClick={start}
            disabled={status === 'streaming'}
          >
            ▶ Start stream
          </button>
          <button
            type="button"
            className="btn"
            onClick={togglePause}
            disabled={status === 'idle' || status === 'done'}
          >
            {status === 'paused' ? '⏵ Resume' : '⏸ Pause'}
          </button>
          <button type="button" className="btn" onClick={reset}>
            ↺ Reset
          </button>
          <button
            type="button"
            className="btn"
            onClick={finish}
            disabled={status === 'done'}
          >
            ⏭ Skip to end
          </button>
        </div>

        <div className="controls__sliders">
          <label className="control">
            <span>
              Typing speed: <b>{speed} ms</b> per chunk
            </span>
            <input
              type="range"
              min={5}
              max={100}
              step={5}
              value={speed}
              onChange={(event) => setSpeed(Number(event.target.value))}
            />
          </label>
          <label className="control">
            <span>
              Chunk size: <b>{chunkSize}</b> chars
            </span>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={chunkSize}
              onChange={(event) => setChunkSize(Number(event.target.value))}
            />
          </label>
        </div>

        <div className="progress">
          <div className="progress__fill" style={{ width: `${progress}%` }} />
        </div>
      </section>

      <section className="stream-panel">
        <StreamRenderer
          content={content}
          isFinished={status === 'done'}
          components={components}
          renderCode={renderCode}
          renderFallbackComponent={renderFallback}
        />
        {content.length === 0 && (
          <p className="stream-empty">
            Press "Start stream" to watch an LLM answer turn into live blocks.
            Widgets never re-render after they are built — no matter what you
            click inside them.
          </p>
        )}
      </section>
    </div>
  );
}
