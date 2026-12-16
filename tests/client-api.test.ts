import test from 'node:test';
import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import { CLIENT_TIMEOUT_MS, requestXqcifyStream } from '../src/client/api.ts';
import { createSseParser, encodeSseEvent } from '../src/shared/protocol.ts';

test('requestXqcifyStream parses streamed SSE frames and surfaces stream errors', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () => {
      const encoder = new TextEncoder();
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(
            encoder.encode(encodeSseEvent({ event: 'delta', data: { text: '火力全开！！' } })),
          );
          controller.enqueue(
            encoder.encode(encodeSseEvent({ event: 'delta', data: { text: '立刻修完！' } })),
          );
          controller.enqueue(
            encoder.encode(
              encodeSseEvent({
                event: 'done',
                data: {
                  text: '火力全开！！立刻修完！',
                  language: 'zh',
                  angleId: 'crisis-alarm',
                  provider: 'deepseek-account',
                  model: 'deepseek-flash',
                },
              }),
            ),
          );
          controller.close();
        },
      });
      return new Response(body, {
        status: 200,
        headers: { 'content-type': 'text/event-stream' },
      });
    }) as typeof fetch;

    const deltas: string[] = [];
    const result = await requestXqcifyStream(
      { prompt: '修一下 bug' },
      { onDelta: (d) => deltas.push(d) },
    );

    assert.deepEqual(deltas, ['火力全开！！', '立刻修完！']);
    assert.equal(result.text, '火力全开！！立刻修完！');
    assert.equal(result.angleId, 'crisis-alarm');

    // Verify SSE error event rejects cleanly.
    globalThis.fetch = (async () => {
      const encoder = new TextEncoder();
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(
            encoder.encode(
              encodeSseEvent({ event: 'error', data: { message: 'upstream unavailable' } }),
            ),
          );
          controller.close();
        },
      });
      return new Response(body, {
        status: 200,
        headers: { 'content-type': 'text/event-stream' },
      });
    }) as typeof fetch;

    await assert.rejects(
      () => requestXqcifyStream({ prompt: '修一下 bug' }, { onDelta: () => {} }),
      /upstream unavailable/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

const done = {
  text: '完成', language: 'zh', angleId: 'slop-critic', provider: 'memory', model: 'local',
} as const;

test('SSE rejects malformed frames, validates each event and propagates callback errors', () => {
  for (const [event, data] of [
    ['delta', { text: 42 }], ['delta', []], ['done', null], ['error', { message: false }],
    ['meta', { ...done, provider: null }], ['meta', { ...done, language: 'fr' }],
    ['done', { ...done, angleId: 'bogus' }], ['done', { ...done, language: null }],
    ['done', { ...done, model: 1 }], ['done', { ...done, text: '   ' }], ['unknown', {}],
  ]) {
    assert.throws(() => createSseParser(() => assert.fail()).push(
      'event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n',
    ), /Invalid SSE/);
  }
  const parser = createSseParser(() => { throw new Error('callback failed'); });
  assert.throws(() => parser.push('event: delta\ndata: {"text":"ok"}\n\n'), /callback failed/);
  parser.push('event: delta\ndata: {');
  assert.throws(() => parser.flush(), /Invalid JSON/);
});

test('client stops at terminal frames, cancels hanging readers, and cleans up even on errors', async t => {
  const delta = encodeSseEvent({ event: 'delta', data: { text: '💡' } });
  const end = encodeSseEvent({ event: 'done', data: done });
  const upstreamError = encodeSseEvent({ event: 'error', data: { message: 'broken' } });
  const outer = new AbortController();
  let cancelled = 0;
  let frame = '';
  let response!: Response;
  t.mock.method(globalThis, 'fetch', async () => {
    response = new Response(new ReadableStream<Uint8Array>({
      start(controller) {
        for (const byte of new TextEncoder().encode(frame)) controller.enqueue(Uint8Array.of(byte));
      },
      cancel() { cancelled++; },
    }));
    return response;
  });
  const run = (onDelta: (delta: string) => void) =>
    requestXqcifyStream({ prompt: 'input' }, { onDelta }, outer.signal);
  frame = (delta + end + delta).replaceAll('\n', '\r\n');
  const deltas: string[] = [];
  assert.deepEqual(await run(d => deltas.push(d)), done);
  assert.deepEqual(deltas, ['💡']);
  assert.equal(cancelled, 1);
  assert.equal(response.body?.locked, false);
  frame = upstreamError;
  await assert.rejects(run(() => {}), /broken/);
  frame = 'event: delta\ndata: {}\n\n';
  await assert.rejects(run(() => {}), /Invalid SSE/);
  frame = delta;
  await assert.rejects(run(() => { throw new Error('business error'); }), /business error/);
  assert.equal(cancelled, 4);
  assert.equal(response.body?.locked, false);
  assert.equal(getEventListeners(outer.signal, 'abort').length, 0);
});

test('client timeout and caller abort cover pending headers and stalled streams', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let aborted = 0;
  let cancelled = 0;
  let hangHeaders = true;
  t.mock.method(globalThis, 'fetch', async (_url: string, options: RequestInit) => {
    options.signal?.addEventListener('abort', () => { aborted++; });
    if (hangHeaders) return new Promise<Response>(() => {});
    return new Response(new ReadableStream({ cancel() { cancelled++; } }));
  });
  for (const mode of ['headers', 'reader', 'caller']) {
    hangHeaders = mode === 'headers';
    const ac = new AbortController();
    const pending = requestXqcifyStream({ prompt: 'input' }, { onDelta() {} }, ac.signal);
    await new Promise<void>(resolve => setImmediate(resolve));
    if (mode === 'caller') ac.abort(new Error('user cancelled'));
    else t.mock.timers.tick(CLIENT_TIMEOUT_MS);
    await assert.rejects(pending, mode === 'caller' ? /user cancelled/ : /timed out/);
    assert.equal(getEventListeners(ac.signal, 'abort').length, 0);
  }
  assert.equal(aborted, 3);
  assert.equal(cancelled, 2);
});

test('SSE completion ignores any trailing frames already in the same network chunk', async t => {
  const end = encodeSseEvent({ event: 'done', data: done });
  t.mock.method(globalThis, 'fetch', async () => new Response(end + 'event: error\ndata: {}\n\n'));
  assert.deepEqual(await requestXqcifyStream({ prompt: 'x' }, { onDelta: assert.fail }), done);
});
