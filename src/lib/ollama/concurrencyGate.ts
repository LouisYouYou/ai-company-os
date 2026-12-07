// Module-level semaphore for Ollama local inference.
// M5 24GB: concurrency = 1 (avoid loading multiple large models simultaneously)

const MAX_CONCURRENT = 1;

let _inFlight = 0;
const _waiters: Array<() => void> = [];

/**
 * Acquire a slot for Ollama inference.
 * Returns a release function — always call it in a finally block.
 */
export async function acquireOllamaSlot(): Promise<() => void> {
  if (_inFlight < MAX_CONCURRENT) {
    _inFlight++;
    return () => _release();
  }

  return new Promise<() => void>((resolve) => {
    _waiters.push(() => {
      _inFlight++;
      resolve(() => _release());
    });
  });
}

function _release(): void {
  _inFlight = Math.max(0, _inFlight - 1);
  if (_waiters.length > 0) {
    const next = _waiters.shift()!;
    next();
  }
}

export function getOllamaQueueDepth(): number {
  return _waiters.length;
}

export function getOllamaInFlight(): number {
  return _inFlight;
}
