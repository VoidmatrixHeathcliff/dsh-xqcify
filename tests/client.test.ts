import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { Context } from '@deepseek-ai/cordis';
import type { SessionInput, SessionInputSnapshot } from '../src/client/draft.ts';
import { CLIENT_TIMEOUT_MS } from '../src/client/api.ts';
import { encodeSseEvent, type XqcifyStreamRequestBody } from '../src/shared/protocol.ts';
import { clientHarness } from './client-harness.ts';

const settle = () => new Promise<void>(resolve => setImmediate(resolve));
const original = '    original text\n';

function editor(text = original) {
  let state: SessionInputSnapshot = { draft: text, draftRev: 0, phase: 'plain', occurrences: [] };
  const listeners = new Set<() => void>();
  const errors: string[] = [];
  const writes: string[] = [];
  function update(changes: Partial<SessionInputSnapshot>, publish = true) {
    state = { ...state, draftRev: state.draftRev! + 1, ...changes };
    if (publish) listeners.forEach(listener => listener());
  }
  const input: SessionInput = {
    state: {
      getSnapshot: () => state,
      subscribe(listener) {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
      },
    },
    setDraft(draft) { writes.push(draft); update({ draft }); },
    focus() {},
    notify(_level, message) { errors.push(message); },
  };
  return { input, update, errors, writes, listeners, read: () => state.draft };
}

test('real Cordis loads client apply and both slot injectors read active locale and the bound editor', async () => {
  const root = new Context();
  const { client } = clientHarness();
  const first = editor();
  let selected = first;
  let active = 'zh';
  type Entry = { name: string; inject(id?: string): {
    getLocale(): string; input?: SessionInput; hooks?: { inputState: SessionInput['state'] };
  } };
  const slots = new Map<string, Entry>();
  try {
    root.provide('slots', {
      inject(_name: string, register: () => () => void) { return register(); },
      register(entry: Entry) {
        slots.set(entry.name, entry);
        return () => { slots.delete(entry.name); };
      },
    });
    root.provide('locale', { getSnapshot: () => ({ active }) });
    root.provide('sessions', { binding: (id: string) => ({ ctx: id }) });
    root.provide('conversation', { input: { for: () => selected.input } });
    await root.plugin({
      inject: client.inject,
      apply(ctx: Context) { client.apply(ctx as unknown as Parameters<typeof client.apply>[0]); },
    });
    assert.equal(slots.size, 2);
    const controls = slots.get('conversation.input.right')!.inject('one');
    const settings = slots.get('settings.section')!.inject();
    for (active of ['zh', 'en']) {
      assert.equal(controls.getLocale(), active);
      assert.equal(settings.getLocale(), active);
    }
    selected = editor('second');
    controls.input!.setDraft('changed');
    assert.equal(controls.hooks!.inputState.getSnapshot().draftRev, 1);
    assert.equal(first.read(), 'changed');
    assert.equal(selected.read(), 'second');
  } finally {
    await root.fiber.dispose();
  }
  assert.equal(slots.size, 0);
});

function composer(t: TestContext) {
  const ui = clientHarness();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const first = editor();
  const calls: Array<{
    body: XqcifyStreamRequestBody;
    signal: AbortSignal;
    respond(frame: string): void;
    reject(err: Error): void;
  }> = [];
  t.mock.method(globalThis, 'fetch', (_url: string, options: RequestInit) => new Promise<Response>((resolve, reject) => {
    calls.push({
      body: JSON.parse(String(options.body)), signal: options.signal!,
      respond: frame => resolve(new Response(frame)), reject,
    });
  }));
  function render(session = first, id = 'first', locale = 'en') {
    ui.render(ui.client.XqcifyControls, {
      sessionId: id, input: session.input, getLocale: () => locale,
      useInputState: selector => selector(session.input.state.getSnapshot()),
    });
  }
  function advance(ms: number) {
    for (let i = 0; i < ms; i += 10) t.mock.timers.tick(10);
  }
  const primary = () => ui.find('button').at(-1)!;
  const click = () => primary().onClick();
  async function finish() {
    const text = 'output';
    calls.at(-1)!.respond(encodeSseEvent({ event: 'delta', data: { text } }) +
      encodeSseEvent({ event: 'done', data: {
        text, language: 'en', angleId: 'slop-critic', provider: 'memory', model: 'local',
      } }));
    await settle();
    advance(500);
    await settle();
    render();
    assert.equal(first.read(), text);
    assert.equal(ui.find('button').length, 3);
  }
  t.after(() => ui.unmount());
  render();
  return { ...ui, first, calls, render, advance, primary, click, finish };
}

test('switch and unmount restore only the old owned draft and abort its request', async t => {
  const app = composer(t);
  const second = editor('second session');
  app.click();
  app.advance(400);
  assert.notEqual(app.first.read(), original);
  app.render(second, 'second');
  assert.equal(app.first.read(), original);
  assert.equal(app.first.listeners.size, 0);
  assert.equal(app.calls[0]!.signal.aborted, true);
  assert.equal(second.writes.length, 0);
  app.render(second, 'second');
  app.click();
  app.advance(450);
  assert.notEqual(second.read(), 'second session');
  app.unmount();
  await settle();
  assert.equal(second.read(), 'second session');
  assert.equal(app.calls[1]!.signal.aborted, true);
  assert.equal(second.listeners.size, 0);
});

test('external edits, clear, send, same-text revisions or references terminate without a write', async t => {
  const app = composer(t);
  for (const change of [
    { draft: 'my edit' }, { draft: '' }, { phase: 'sending' as const }, {},
    { occurrences: [{}] }, { quotes: [{}] },
  ]) {
    app.first.update({ draft: original, phase: 'plain', occurrences: [], quotes: [] });
    app.render();
    app.click();
    app.advance(410);
    const before = app.first.writes.length;
    app.first.update(change);
    const preserved = app.first.read();
    app.advance(2000);
    await settle();
    assert.equal(app.calls.at(-1)!.signal.aborted, true);
    assert.equal(app.first.writes.length, before);
    assert.equal(app.first.read(), preserved);
    assert.equal(app.first.listeners.size, 0);
  }
  assert.equal(app.first.errors.length, 0);
});

test('frame and unmount guards check live state even before an editor notification', t => {
  const app = composer(t);
  app.click();
  app.advance(400);
  app.first.update({ draft: 'preserve' }, false);
  app.advance(200);
  assert.equal(app.calls[0]!.signal.aborted, true);
  app.render();
  app.click();
  app.advance(400);
  app.first.update({ draft: 'preserve on unmount' }, false);
  app.unmount();
  assert.equal(app.first.read(), 'preserve on unmount');
});

test('structured drafts are locked, including rc.3 semantic quotes, even on stale clicks', t => {
  const app = composer(t);
  const staleClick = app.primary().onClick;
  app.first.update({ occurrences: [{}] });
  app.render(app.first, 'first', 'zh');
  assert.equal(app.primary().disabled, true);
  assert.match(app.find('tooltip')[0]!.label, /文件引用/);
  staleClick();
  app.first.update({ occurrences: [] });
  Object.defineProperty(app.first.input, 'draftSnapshot', { value: { quotes: [{}] } });
  app.render();
  assert.equal(app.primary().disabled, true);
  assert.match(app.find('tooltip')[0]!.label, /quote blocks/);
  app.click();
  assert.equal(app.calls.length, 0);
  assert.equal(app.first.writes.length, 0);
});

test('cancel and retry in the same turn cannot let the old catch/finally reset the new run', async t => {
  const app = composer(t);
  app.click();
  app.advance(400);
  app.click();
  assert.equal(app.first.read(), original);
  app.click();
  app.calls[0]!.reject(new Error('late rejection'));
  await settle();
  app.render();
  assert.equal(app.primary()['aria-busy'], true);
  assert.equal(app.calls.length, 2);
  assert.equal(app.calls[1]!.signal.aborted, false);
  assert.equal(app.first.errors.length, 0);
  app.advance(450);
  assert.notEqual(app.first.read(), original);
  app.click();
  assert.equal(app.first.read(), original);
  assert.equal(app.calls[1]!.signal.aborted, true);
});

test('reroll cancel, error or timeout restores the first original, never the prior rewrite', async t => {
  const app = composer(t);
  for (const mode of ['cancel', 'error', 'timeout']) {
    app.click();
    await app.finish();
    app.find('button')[1]!.onClick();
    const call = app.calls.at(-1)!;
    assert.deepEqual(call.body, { prompt: original, previousAttempt: 'output', excludeAngleIds: ['slop-critic'] });
    app.advance(400);
    if (mode === 'cancel') app.click();
    if (mode === 'error') call.respond(encodeSseEvent({ event: 'error', data: { message: 'interrupted' } }));
    if (mode === 'timeout') t.mock.timers.tick(CLIENT_TIMEOUT_MS);
    await settle();
    app.render();
    assert.equal(app.first.read(), original);
    assert.equal(app.find('button').length, 1);
  }
  assert.equal(app.first.errors.length, 2);
  assert.match(app.first.errors[1]!, /timed out/);
});

test('reserved rc.3 editor markers in deltas or final text restore the original draft', async t => {
  const app = composer(t);
  for (const frame of [
    encodeSseEvent({ event: 'delta', data: { text: 'partial\uFFFC' } }),
    encodeSseEvent({ event: 'done', data: {
      text: 'output\uE100', language: 'en', angleId: 'slop-critic', provider: 'memory', model: 'local',
    } }),
  ]) {
    app.click();
    app.advance(1200);
    assert.equal(app.first.read(), '');
    app.calls.at(-1)!.respond(frame);
    await settle();
    app.render();
    assert.equal(app.first.read(), original);
    assert.match(app.first.errors.at(-1)!, /reserved editor placeholder/);
  }
});

test('an external edit during typing survives the pending finish and clears memory', async t => {
  const app = composer(t);
  app.click();
  app.calls[0]!.respond(encodeSseEvent({ event: 'delta', data: { text: 'streamed result' } }) +
    encodeSseEvent({ event: 'done', data: {
      text: 'sanitized result', language: 'en', angleId: 'token-maniac', provider: 'memory', model: 'local',
    } }));
  await settle();
  app.advance(120);
  assert.ok(app.first.read().startsWith('s'));
  app.first.update({ draft: 'user wins' });
  app.advance(1200);
  await settle();
  app.render();
  assert.equal(app.first.read(), 'user wins');
  assert.equal(app.find('button').length, 1);
});

test('settings lock every field, reject duplicate saves and ignore late responses after cleanup', async t => {
  const ui = clientHarness();
  const calls: { signal: AbortSignal; respond(model: string): void }[] = [];
  t.mock.method(globalThis, 'fetch', (_url: string, options: RequestInit) => new Promise<Response>(resolve => {
    calls.push({
      signal: options.signal!,
      respond(model) {
        const customRoute = { provider: 'memory', model };
        resolve(Response.json({
          defaultRoute: null, customRoute, effectiveRoute: customRoute,
          models: [{ ...customRoute, modelName: model, providerName: 'Memory' }],
        }));
      },
    });
  }));
  const render = () => ui.render(ui.client.XqcifySettingsSection, { getLocale: () => 'en' });
  render();
  calls[0]!.respond('first');
  await settle();
  render();
  const save = ui.find('button')[0]!.onClick;
  save();
  save();
  assert.equal(calls.length, 2);
  render();
  const controls = [...ui.find('input'), ...ui.find('select'), ...ui.find('button')];
  assert.equal(controls.length, 7);
  assert.ok(controls.every(control => control.disabled));
  calls[1]!.respond('saved');
  await settle();
  render();
  assert.equal(ui.find('input').at(-1)!.value, 'saved');
  assert.ok(ui.find('input').every(field => !field.disabled));
  ui.find('button')[1]!.onClick();
  ui.unmount();
  assert.ok(calls[2]!.signal.aborted);
  render();
  calls[3]!.respond('fresh');
  await settle();
  render();
  ui.find('input').at(-1)!.onChange({ target: { value: 'new edit' } });
  calls[2]!.respond('stale save');
  await settle();
  render();
  assert.equal(ui.find('input').at(-1)!.value, 'new edit');
  ui.unmount();
});
