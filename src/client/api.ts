import { createSseParser, XQCIFY_CONFIG_PATH, XQCIFY_MODELS_PATH, XQCIFY_STREAM_PATH } from '../shared/protocol.ts';
import type {
  XqcifyConfigRequestBody,
  XqcifyModelsResponse,
  XqcifySseEvent,
  XqcifyStreamRequestBody,
} from '../shared/protocol.ts';

/**
 * Resolve document-relative API route paths (matching DSH's own client convention,
 * e.g. `api/xqcify/stream`, so sub-path deployments and Electron shells resolve cleanly).
 */
function relativeApiUrl(absolutePath: string): string {
  return absolutePath.startsWith('/') ? absolutePath.slice(1) : absolutePath;
}

export interface StreamXqcifyClientCallbacks {
  readonly onDelta: (delta: string) => void;
  readonly onMeta?: (meta: Extract<XqcifySseEvent, { event: 'meta' }>['data']) => void;
}

export type StreamXqcifyClientResult = Extract<XqcifySseEvent, { event: 'done' }>['data'];

// Allow the Host's full 120s configured timeout plus transport overhead.
export const CLIENT_TIMEOUT_MS = 130_000;

export async function requestXqcifyStream(
  body: XqcifyStreamRequestBody,
  callbacks: StreamXqcifyClientCallbacks,
  signal?: AbortSignal,
): Promise<StreamXqcifyClientResult> {
  signal?.throwIfAborted();
  const controller = new AbortController();
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  const cancelReader = () => {
    // A producer's cancel hook may never settle. Cleanup must not delay the result.
    void reader?.cancel().catch(() => {});
  };
  const forwardAbort = () => controller.abort(signal?.reason);
  let rejectAbort!: (reason: unknown) => void;
  const aborted = new Promise<never>((_, reject) => { rejectAbort = reject; });
  const onAbort = () => {
    cancelReader();
    rejectAbort(controller.signal.reason);
  };
  const timeout = setTimeout(() => {
    controller.abort(new Error('xQcify request timed out.'));
  }, CLIENT_TIMEOUT_MS);
  signal?.addEventListener('abort', forwardAbort, { once: true });
  controller.signal.addEventListener('abort', onAbort, { once: true });

  try {
    const response = await Promise.race([aborted, fetch(relativeApiUrl(XQCIFY_STREAM_PATH), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    })]);
    controller.signal.throwIfAborted();
    if (!response.ok) {
      const json = await Promise.race([aborted, response.json().catch(() => null)]) as { error?: unknown } | null;
      throw new Error(typeof json?.error === 'string' ? json.error : `HTTP ${response.status}`);
    }
    if (!response.body) throw new Error('Empty streaming response body.');

    let result: StreamXqcifyClientResult | undefined;
    const parser = createSseParser((event) => {
      controller.signal.throwIfAborted();
      switch (event.event) {
        case 'delta': return callbacks.onDelta(event.data.text);
        case 'meta': return callbacks.onMeta?.(event.data);
        case 'done': result = event.data; break;
        case 'error': throw new Error(event.data.message);
      }
    });
    reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8', { fatal: true });
    while (!result) {
      const { value, done } = await reader.read();
      controller.signal.throwIfAborted();
      if (done) {
        parser.push(decoder.decode());
        parser.flush();
        break;
      }
      parser.push(decoder.decode(value, { stream: true }));
    }
    if (!result) throw new Error('Stream ended before receiving completion payload.');
    return result;
  } catch (error) {
    controller.signal.throwIfAborted();
    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', forwardAbort);
    controller.signal.removeEventListener('abort', onAbort);
    cancelReader();
    reader?.releaseLock();
  }
}

export async function fetchXqcifyModels(signal?: AbortSignal): Promise<XqcifyModelsResponse> {
  const response = await fetch(relativeApiUrl(XQCIFY_MODELS_PATH), {
    method: 'GET',
    signal,
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return (await response.json()) as XqcifyModelsResponse;
}

export async function saveXqcifyModelConfig(
  body: XqcifyConfigRequestBody,
  signal?: AbortSignal,
): Promise<XqcifyModelsResponse> {
  const response = await fetch(relativeApiUrl(XQCIFY_CONFIG_PATH), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) {
    let message = `HTTP ${response.status}`;
    try {
      const errJson = (await response.json()) as { error?: string };
      if (errJson?.error) message = errJson.error;
    } catch {
      // Ignore non-JSON error body.
    }
    throw new Error(message);
  }
  return (await response.json()) as XqcifyModelsResponse;
}
