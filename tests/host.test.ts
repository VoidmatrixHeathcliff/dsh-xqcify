import test from 'node:test';
import assert from 'node:assert/strict';
import { Context } from '@deepseek-ai/cordis';
import {
  LlmAdapter, LlmRuntime, ReasoningEffortId, isAgentLoopRequest,
  type GenerateOptions, type StreamChunk,
} from '@deepseek-ai/dsh-llm';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { MAX_PREVIOUS_ATTEMPT_CHARS, MAX_PROMPT_CHARS, MAX_TOTAL_INPUT_CHARS } from '../src/core/index.ts';
import {
  apply,
  inject,
  defaultPersistPath,
  XQCIFY_CONFIG_PATH,
  XQCIFY_MODELS_PATH,
  XQCIFY_STREAM_PATH,
  XqcifyModelConfigStore,
  createSseParser,
  registerXqcCommand,
  registerXqcifyRoutes,
  type XqcifyModelsResponse,
  type XqcifySseEvent,
} from '../src/host/index.ts';
import type {
  DshCommandInvocationLike,
  DshCommandResultLike,
  DshConnectionFetchRouteLike,
  DshHostContext,
} from '../src/host/types.ts';

function createFakeHostContext(chunks: string[], finish: string | null = 'stop') {
  const recordedCalls: Array<{
    provider: string;
    model: string;
    system?: string;
    tools?: unknown;
    reasoningEffort?: string;
  }> = [];

  const ctx = {
    llm: {
      listProviders: () => [{ id: 'deepseek-account', name: 'DeepSeek' }],
      listModels: async (provider: string) =>
        provider === 'deepseek-account'
          ? [
              { id: 'deepseek-flash', name: 'DeepSeek Flash' },
              { id: 'deepseek-reasoner', name: 'DeepSeek Reasoner' },
            ]
          : [],
      prepareCall: async (
        config: { provider: string; model: string; maxTokens?: number },
        _signal?: AbortSignal,
        configure?: (controls: Record<string, unknown>, model: unknown) => Record<string, unknown>,
      ) => {
        const nextControls = configure
          ? configure(config, { reasoning: { efforts: [{ id: 'none' }, { id: 'high' }] } })
          : { maxTokens: config.maxTokens };
        const fullConfig = {
          provider: config.provider,
          model: config.model,
          ...nextControls,
        };
        return {
          config: fullConfig,
          stream: (options: Record<string, unknown>) => {
            recordedCalls.push({
              provider: String(options.provider),
              model: String(options.model),
              system: typeof options.system === 'string' ? options.system : undefined,
              tools: options.tools,
              reasoningEffort:
                typeof options.reasoningEffort === 'string' ? options.reasoningEffort : undefined,
            });
            return (async function* () {
              for (const text of chunks) {
                yield { type: 'text-delta', index: 0, text };
              }
              if (finish) yield { type: 'finish', reason: { kind: finish, failure: { message: 'upstream' } } };
            })();
          },
        };
      },
    },
    get: (name: string) => {
      if (name === 'agentDefaultModel') {
        return {
          currentSelection: () => ({
            provider: 'deepseek-account',
            model: 'deepseek-flash',
          }),
        };
      }
      return undefined;
    },
  } as unknown as DshHostContext;

  return { ctx, recordedCalls };
}

test('Host /xqc command rewrites prompt cleanly with zero tools and fastest reasoning effort', async () => {
  const { ctx, recordedCalls } = createFakeHostContext([
    '警报全拉响！！',
    '立刻把登录接口修干净！',
  ]);
  const store = new XqcifyModelConfigStore({}, null);

  let registeredHandler:
    | ((inv: DshCommandInvocationLike) => DshCommandResultLike | Promise<DshCommandResultLike>)
    | undefined;

  registerXqcCommand(
    ctx,
    {
      register: (def) => {
        assert.equal(def.name, 'xqc');
        registeredHandler = def.handler;
        return () => {};
      },
    },
    store,
    { maxOutputTokens: 1024, timeoutMs: 10_000 },
  );

  assert.ok(registeredHandler);

  // Blank input returns usage guidance without calling LLM.
  const emptyRes = await registeredHandler({
    rawInput: '   ',
    signal: new AbortController().signal,
  });
  assert.equal(emptyRes.kind, 'error');
  assert.match(emptyRes.text ?? '', /\/xqc/);
  assert.match(emptyRes.text ?? '', /dsh headless/);
  assert.equal(recordedCalls.length, 0);

  // Real prompt rewrites via pure text-only LLM call.
  const okRes = await registeredHandler({
    rawInput: '帮我修一下登录接口',
    signal: new AbortController().signal,
  });
  assert.equal(okRes.kind, 'success');
  assert.equal(okRes.text, '警报全拉响！！立刻把登录接口修干净！');
  assert.equal(recordedCalls.length, 1);
  assert.equal(recordedCalls[0]!.provider, 'deepseek-account');
  assert.equal(recordedCalls[0]!.model, 'deepseek-flash');
  assert.equal(recordedCalls[0]!.tools, undefined, 'Must never attach tools to rewrite calls');
  assert.equal(recordedCalls[0]!.reasoningEffort, 'none');
});

test('Host HTTP routes stream SSE events and persist in-memory model overrides', async () => {
  const { ctx, recordedCalls } = createFakeHostContext(['别磨蹭了！！', '把按钮改成深蓝色！']);
  const store = new XqcifyModelConfigStore({}, null);
  const routes = new Map<string, DshConnectionFetchRouteLike>();

  registerXqcifyRoutes(
    ctx,
    {
      fetch: {
        register: (route) => {
          routes.set(route.path, route);
          return async () => {
            routes.delete(route.path);
          };
        },
      },
    },
    store,
    { maxOutputTokens: 1024, timeoutMs: 10_000 },
  );

  // 1. Inspect default models endpoint
  const modelsRoute = routes.get(XQCIFY_MODELS_PATH)!;
  const initialRes = await modelsRoute.fetch(new Request('http://127.0.0.1/api/xqcify/models'));
  const initialJson = (await initialRes.json()) as XqcifyModelsResponse;
  assert.equal(initialJson.defaultRoute?.model, 'deepseek-flash');
  assert.equal(initialJson.customRoute, null);
  assert.equal(initialJson.effectiveRoute?.model, 'deepseek-flash');
  assert.equal(initialJson.models.length, 2);

  // 2. Apply custom advanced model override
  const configRoute = routes.get(XQCIFY_CONFIG_PATH)!;
  const setRes = await configRoute.fetch(
    new Request('http://127.0.0.1/api/xqcify/config', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ provider: 'deepseek-account', model: 'deepseek-reasoner' }),
    }),
  );
  assert.equal(setRes.status, 200);
  const updatedJson = (await setRes.json()) as XqcifyModelsResponse;
  assert.equal(updatedJson.effectiveRoute?.model, 'deepseek-reasoner');

  // 3. Stream rewrite via SSE and verify parsed events + custom model used
  const streamRoute = routes.get(XQCIFY_STREAM_PATH)!;
  const sseRes = await streamRoute.fetch(
    new Request('http://127.0.0.1/api/xqcify/stream', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt: '把按钮改成深蓝色' }),
    }),
  );
  assert.equal(sseRes.status, 200);
  assert.match(sseRes.headers.get('content-type') ?? '', /text\/event-stream/);

  const events: XqcifySseEvent[] = [];
  const parser = createSseParser((ev) => events.push(ev));
  const rawBody = await sseRes.text();
  // Feed in tiny irregular slices to test SSE framing resilience.
  for (let i = 0; i < rawBody.length; i += 7) {
    parser.push(rawBody.slice(i, i + 7));
  }
  parser.flush();

  const deltas = events.filter((e) => e.event === 'delta').map((e) => e.data.text);
  const done = events.find((e) => e.event === 'done');
  assert.deepEqual(deltas, ['别磨蹭了！！', '把按钮改成深蓝色！']);
  assert.ok(done && done.event === 'done');
  assert.equal(done.data.text, '别磨蹭了！！把按钮改成深蓝色！');
  assert.equal(done.data.model, 'deepseek-reasoner');
  assert.equal(recordedCalls[0]!.model, 'deepseek-reasoner');

  // 4. Reset custom model back to follow DSH default
  const resetRes = await configRoute.fetch(
    new Request('http://127.0.0.1/api/xqcify/config', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ provider: null, model: null }),
    }),
  );
  const resetJson = (await resetRes.json()) as XqcifyModelsResponse;
  assert.equal(resetJson.customRoute, null);
  assert.equal(resetJson.effectiveRoute?.model, 'deepseek-flash');
});

function routeRegistry() {
  const routes = new Map<string, DshConnectionFetchRouteLike>();
  const connection = {
    fetch: {
      register(route: DshConnectionFetchRouteLike) {
        routes.set(route.path, route);
        return async () => { routes.delete(route.path); };
      },
    },
  };
  const request = (path: string, body?: unknown) => routes.get(path)!.fetch(
    new Request('http://memory.test' + path, body === undefined ? {} : {
      method: 'POST', body: JSON.stringify(body),
    }),
  );
  return { connection, request, routes };
}

function mountRoutes(ctx: DshHostContext, store = new XqcifyModelConfigStore({}, null)) {
  const { connection, request } = routeRegistry();
  registerXqcifyRoutes(ctx, connection, store, { maxOutputTokens: 512, timeoutMs: 5000 });
  return request;
}

async function readEvents(response: Response) {
  const events: XqcifySseEvent[] = [];
  const parser = createSseParser(event => events.push(event));
  parser.push(await response.text());
  parser.flush();
  return events;
}

test('real Cordis + rc.3 LlmRuntime dispatch initial, reroll and slash calls to a memory-only adapter', async () => {
  const root = new Context();
  const calls: GenerateOptions[] = [];
  class MemoryAdapter extends LlmAdapter {
    override async resolveModel(provider: string, id: string) {
      return {
        provider, id, name: id,
        reasoning: { efforts: [{ id: ReasoningEffortId('none'), name: 'None' }] },
      };
    }
    async *stream(options: GenerateOptions): AsyncIterable<StreamChunk> {
      calls.push(options);
      const text = 'memory response';
      yield { type: 'block-start', index: 0, blockType: 'text' };
      yield { type: 'text-delta', index: 0, text };
      yield { type: 'block-end', index: 0, block: { type: 'text', text } };
      yield { type: 'finish', reason: { kind: 'stop' } };
    }
  }

  const { connection, request, routes } = routeRegistry();
  let handler: ((inv: DshCommandInvocationLike) => Promise<DshCommandResultLike>) | undefined;
  try {
    await root.plugin(LlmRuntime);
    const llm = root.get('llm');
    assert.ok(llm instanceof LlmRuntime);
    llm.registerAdapter(['memory'], new MemoryAdapter());
    root.provide('agentDefaultModel', { currentSelection: () => ({ provider: 'memory', model: 'local' }) });
    root.provide('connection', connection);
    root.provide('commands', {
      register(def: { handler: typeof handler }) {
        handler = def.handler;
        return () => { handler = undefined; };
      },
    });
    await root.plugin({
      inject,
      apply(ctx: Context) { apply(ctx, { maxOutputTokens: 512 }, { persistPath: null }); },
    });
    assert.equal(routes.size, 3);
    const prompt = '    first\n  next\n';
    for (const previousAttempt of [undefined, 'earlier response']) {
      const response = await request(XQCIFY_STREAM_PATH, { prompt, previousAttempt });
      assert.equal(response.status, 200);
      const events = await readEvents(response);
      assert.deepEqual(events.map(e => e.event), ['delta', 'meta', 'done'], JSON.stringify(events));
    }
    assert.ok(handler);
    const result = await handler({ rawInput: ' ' + prompt, signal: new AbortController().signal });
    assert.deepEqual(result, { kind: 'success', text: 'memory response' });
    assert.deepEqual(calls.map(c => c.temperature), [0.85, 0.95, 0.85]);
    for (const call of calls) {
      assert.equal(call.tools, undefined);
      assert.equal(isAgentLoopRequest(call), false);
      assert.equal(call.reasoningEffort, 'none');
      assert.equal(call.maxTokens, 512);
      const block = call.messages[0]?.content[0];
      assert.ok(block?.type === 'text');
      assert.ok(block.text.includes('<user_prompt>\n' + prompt + '\n</user_prompt>'));
    }
  } finally {
    await root.fiber.dispose();
  }
  assert.equal(routes.size, 0);
});

test('partial output is rejected on every abnormal or missing finish', async () => {
  for (const kind of ['max-tokens', 'tool-calls', 'error', 'aborted', 'unknown', null]) {
    const { ctx } = createFakeHostContext(['partial'], kind);
    const events = await readEvents(await mountRoutes(ctx)(XQCIFY_STREAM_PATH, { prompt: 'sample' }));
    assert.deepEqual(events.map(e => e.event), ['delta', 'error']);
    const last = events.at(-1);
    assert.ok(last?.event === 'error');
    assert.match(last.data.message, kind === 'max-tokens' ? /truncated/ : /interrupted/);
    assert.ok(last.data.message.includes(kind ?? 'without a finish'));
  }
});

test('missing default never authorizes another catalog route, explicit selection still works', async () => {
  const { ctx, recordedCalls } = createFakeHostContext(['ok']);
  const noDefault = { ...ctx, get: () => undefined } as unknown as DshHostContext;
  const request = mountRoutes(noDefault);
  const snapshot = await (await request(XQCIFY_MODELS_PATH)).json() as XqcifyModelsResponse;
  assert.equal(snapshot.models.length, 2);
  assert.equal(snapshot.effectiveRoute, null);
  const rejected = await request(XQCIFY_STREAM_PATH, { prompt: 'sample' });
  assert.equal(rejected.status, 400);
  assert.match(await rejected.text(), /configure a default model/i);
  const unavailable = mountRoutes({
    ...ctx,
    get: () => ({ currentSelection: () => ({ provider: 'not-registered', model: 'old' }) }),
  } as unknown as DshHostContext);
  assert.equal((await unavailable(XQCIFY_STREAM_PATH, { prompt: 'sample' })).status, 400);
  assert.equal((await (await unavailable(XQCIFY_MODELS_PATH)).json() as XqcifyModelsResponse).effectiveRoute, null);
  assert.equal(recordedCalls.length, 0);
  const response = await request(XQCIFY_STREAM_PATH, { prompt: 'sample', provider: 'memory', model: 'local' });
  assert.equal((await readEvents(response)).at(-1)?.event, 'done');
  assert.equal(recordedCalls[0]?.provider, 'memory');
});

test('route validates input budgets, preserves overrides on malformed config and filters angles', async () => {
  const { ctx, recordedCalls } = createFakeHostContext(['ok']);
  const initial = { provider: 'memory', model: 'local' };
  const store = new XqcifyModelConfigStore(initial, null);
  const request = mountRoutes(ctx, store);
  for (const body of [null, [], 2, 'string', {}, { provider: null }, { model: false, provider: 1 },
    { provider: ' ', model: '' }, { provider: null, model: 'x' }, { ...initial, extra: 1 }]) {
    assert.equal((await request(XQCIFY_CONFIG_PATH, body)).status, 400);
    assert.deepEqual(store.getOverride(), initial);
  }
  for (const body of [null, { prompt: '   ' }, { prompt: 'x'.repeat(MAX_PROMPT_CHARS + 1) },
    { prompt: 'ok', previousAttempt: [] }, { prompt: 'ok', provider: 'partial' },
    { prompt: 'x', previousAttempt: 'x'.repeat(MAX_PREVIOUS_ATTEMPT_CHARS + 1) },
    { prompt: 'x'.repeat(MAX_PROMPT_CHARS), previousAttempt: 'x'.repeat(MAX_TOTAL_INPUT_CHARS - MAX_PROMPT_CHARS + 1) }]) {
    assert.equal((await request(XQCIFY_STREAM_PATH, body)).status, 400);
  }
  assert.equal(recordedCalls.length, 0);
  const response = await request(XQCIFY_STREAM_PATH, {
    prompt: 'x'.repeat(MAX_PROMPT_CHARS), previousAttempt: 'y'.repeat(MAX_TOTAL_INPUT_CHARS - MAX_PROMPT_CHARS),
    excludeAngleIds: ['sweatshop-ceo', 'crisis-alarm', 'token-maniac', 'slop-critic', 'slop-critic', 0, 'invalid'],
  });
  const last = (await readEvents(response)).at(-1);
  assert.ok(last?.event === 'done');
  assert.equal(last.data.angleId, 'mind-game-boss');
});

test('profile paths isolate all three persisted states and failed writes never commit', async () => {
  const cache = resolve('.cache');
  mkdirSync(cache, { recursive: true });
  const dir = mkdtempSync(join(cache, 'config-test-'));
  const profile = (name: string) => ({
    get: (key: string) => key === 'profileContext' ? { dir: join(dir, name) } : undefined,
  }) as unknown as DshHostContext;
  const env = { DSH_HOME: dir };
  const pathA = defaultPersistPath(profile('A'), env);
  const pathB = defaultPersistPath(profile('B'), env);
  assert.equal(pathA, join(dir, 'A', 'dsh-xqcify.json'));
  assert.equal(pathB, join(dir, 'B', 'dsh-xqcify.json'));
  assert.equal(defaultPersistPath(profile('A'), { ...env, DSH_XQCIFY_CONFIG_PATH: pathB }), pathB);
  const { ctx } = createFakeHostContext([]);
  assert.equal(defaultPersistPath(ctx, env), join(dir, 'dsh-xqcify.json'));

  const initial = { provider: 'static', model: 'original' };
  const custom = { provider: 'custom', model: 'local' };
  const open = (path = pathA) => new XqcifyModelConfigStore(initial, path);
  assert.deepEqual(open().getOverride(), initial);
  open().setOverride(custom.provider, custom.model);
  assert.deepEqual(JSON.parse(readFileSync(pathA, 'utf8')), { mode: 'custom', ...custom });
  assert.deepEqual(open().getOverride(), custom);
  assert.deepEqual(open(pathB).getOverride(), initial);
  open().setOverride(null, null);
  assert.deepEqual(JSON.parse(readFileSync(pathA, 'utf8')), { mode: 'default' });
  assert.equal(open().getOverride(), null);
  writeFileSync(pathA, JSON.stringify(custom));
  assert.deepEqual(open().getOverride(), custom);
  const blocked = open(join(pathA, 'impossible.json'));
  const response = await mountRoutes(ctx, blocked)(XQCIFY_CONFIG_PATH, custom);
  assert.equal(response.status, 500);
  assert.deepEqual(blocked.getOverride(), initial);
  assert.throws(() => blocked.setOverride(null, null));
  assert.deepEqual(blocked.getOverride(), initial);
});
