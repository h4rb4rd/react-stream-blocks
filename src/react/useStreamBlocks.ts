import { useMemo, useRef } from 'react';
import { parseStream } from '../core/parser';
import type { StreamBlock } from '../core/types';

export interface UseStreamBlocksOptions {
  /** `true` when the stream is over: every block is finalized as complete. */
  isFinished?: boolean;
}

/** Finalize a parsed result: nothing may grow anymore. */
function finalizeBlocks(blocks: StreamBlock[]): StreamBlock[] {
  return blocks.map((block) => ({ ...block, isComplete: true }));
}

/**
 * Parses the accumulated stream text into blocks.
 *
 * Reference stability contract: a completed block whose raw source did not
 * change keeps the exact same object reference across renders, so
 * `React.memo` children stay untouched while new tokens append to the
 * stream tail. The cache is validated by `raw` + `isComplete`, which makes
 * a restarted stream and an `isFinished` flip both safe.
 */
export function useStreamBlocks(
  streamText: string,
  options?: UseStreamBlocksOptions,
): StreamBlock[] {
  const cacheRef = useRef(new Map<string, StreamBlock>());
  const isFinished = options?.isFinished === true;

  return useMemo(() => {
    const cache = cacheRef.current;

    // A fresh stream must not inherit completed blocks from a previous one.
    if (streamText === '') cache.clear();

    const parsed = isFinished
      ? finalizeBlocks(parseStream(streamText))
      : parseStream(streamText);

    return parsed.map((block) => {
      if (!block.isComplete) return block;

      const cached = cache.get(block.id);
      if (
        cached &&
        cached.raw === block.raw &&
        cached.isComplete === block.isComplete
      ) {
        return cached;
      }
      cache.set(block.id, block);
      return block;
    });
  }, [streamText, isFinished]);
}
