import { type Locale, TRANSLATE_LIMITS, type TranslateRequest } from '@portfolio/contract';

export type Translate = (segment: string) => Promise<string>;
type Send = (request: TranslateRequest, signal: AbortSignal) => Promise<{ segments: string[] }>;
type Waiting = {
  segment: string;
  resolve: (translated: string) => void;
  reject: (reason: unknown) => void;
};

type Options = {
  send: Send;
  signal: AbortSignal;
  onProgress: (change: { done?: number; total?: number }) => void;
};

export function createTranslator(from: Locale, to: Locale, options: Options): Translate {
  const { send, signal, onProgress } = options;
  let waiting: Waiting[] = [];
  let running = false;

  const nextBatch = () => {
    let characters = 0;
    const end = waiting.findIndex(({ segment }, index) => {
      characters += segment.length;
      return index >= TRANSLATE_LIMITS.segments || characters > TRANSLATE_LIMITS.characters;
    });
    const size = end < 0 ? waiting.length : Math.max(end, 1);
    const batch = waiting.slice(0, size);
    waiting = waiting.slice(size);
    return batch;
  };

  const run = async () => {
    while (waiting.length > 0) {
      const batch = nextBatch();
      try {
        signal.throwIfAborted();
        const segments = batch.map(({ segment }) => segment);
        const reply = await send({ from, to, segments }, signal);
        batch.forEach(({ resolve }, index) => {
          resolve(reply.segments[index] ?? '');
        });
        onProgress({ done: segments.join('').length });
      } catch (error) {
        for (const { reject } of [...batch, ...waiting]) reject(error);
        waiting = [];
      }
    }
    running = false;
  };

  return (segment) =>
    new Promise((resolve, reject) => {
      waiting.push({ segment, resolve, reject });
      onProgress({ total: segment.length });
      if (running) return;
      running = true;
      queueMicrotask(run);
    });
}
