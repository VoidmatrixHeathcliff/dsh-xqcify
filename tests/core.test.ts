import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PromptTransformAnimator,
  MAX_PROMPT_CHARS,
  MAX_PREVIOUS_ATTEMPT_CHARS,
  MAX_TOTAL_INPUT_CHARS,
  normalizeAngleIds,
  XQC_PERSONA_ANGLES,
  buildRewritePrompt,
  computeBackspacePlan,
  detectPromptLanguage,
  pickPersonaAngle,
  sanitizeRewrittenOutput,
  streamXqcify,
  type PersonaAngleId,
  type TimerAdapter,
} from '../src/core/index.ts';

test('detectPromptLanguage handles pure Chinese, pure English, and Chinese mixed with code/paths', () => {
  assert.equal(detectPromptLanguage('帮我修一下登录接口的 500 报错'), 'zh');
  assert.equal(
    detectPromptLanguage(
      '排查 `src/auth/login.ts` 里的 `handleLoginRequest` 为什么返回 500：\n```ts\nexport async function handleLoginRequest(req: Request) { return fetch("https://example.com/api"); }\n```\n修好并补单测。',
    ),
    'zh',
  );
  assert.equal(
    detectPromptLanguage('Fix the flaky 500 error in `src/auth/login.ts` and add unit tests.'),
    'en',
  );
  assert.equal(detectPromptLanguage('Fix src/用户/入口.ts please'), 'en');
  assert.equal(detectPromptLanguage('Check C:\\项目\\用户\\入口.ts'), 'en');
  assert.equal(detectPromptLanguage('修复 src/用户/入口.ts 的 UI bug'), 'zh');
  assert.equal(detectPromptLanguage('修复src/用户/入口.ts的 UI bug'), 'zh');
  assert.equal(detectPromptLanguage('src/用户/入口.ts修复这里的 UI bug'), 'zh');
  assert.equal(detectPromptLanguage('https://test.com，修复这里的 UI bug'), 'zh');
  assert.equal(detectPromptLanguage('Check https://test.com/api修复这里'), 'zh');
  assert.equal(detectPromptLanguage('Fix https://test.com，then test again'), 'en');
});

test('pickPersonaAngle avoids excluded angles until full cycle completes', () => {
  const used: PersonaAngleId[] = [];
  for (let i = 0; i < XQC_PERSONA_ANGLES.length; i += 1) {
    const picked = pickPersonaAngle(used, () => 0);
    assert.ok(!used.includes(picked.id), `Expected fresh angle, got duplicate ${picked.id}`);
    used.push(picked.id);
  }
  assert.equal(used.length, XQC_PERSONA_ANGLES.length);

  // After all 5 angles are exhausted, it wraps around cleanly instead of throwing.
  const wrapped = pickPersonaAngle(used, () => 0);
  assert.equal(wrapped.id, XQC_PERSONA_ANGLES[0]!.id);
  for (const rng of [0, 0.999]) {
    const cycle = [...used].reverse();
    for (let i = 0; i < 5; i++) {
      assert.notEqual(pickPersonaAngle(cycle, () => rng).id, cycle.at(-1));
      cycle.push(cycle.shift()!);
    }
  }
  assert.deepEqual(normalizeAngleIds([null, used[0], 'invalid', used[1], used[0], 3]), [used[1], used[0]]);
});

test('buildRewritePrompt switches temperature and embeds anti-repeat block on reroll', () => {
  const angle = XQC_PERSONA_ANGLES[1]!;
  const first = buildRewritePrompt({
    originalPrompt: '给提交按钮加加载态',
    language: 'zh',
    angle,
  });
  assert.equal(first.temperature, 0.85);
  assert.match(first.userMessage, /纯中文/);
  assert.doesNotMatch(first.userMessage, /previous_attempt_avoid_repeating/);

  const reroll = buildRewritePrompt({
    originalPrompt: '给提交按钮加加载态',
    language: 'zh',
    angle,
    previousAttempt: '上一版暴躁提示词',
  });
  assert.equal(reroll.temperature, 0.95);
  assert.match(reroll.userMessage, /previous_attempt_avoid_repeating/);
  assert.match(reroll.userMessage, /上一版暴躁提示词/);
});

test('sanitizeRewrittenOutput strips outer quotes without touching inner code blocks', () => {
  assert.equal(sanitizeRewrittenOutput('  “火力全开把 `a.ts` 修好！”  '), '火力全开把 `a.ts` 修好！');
  const withCode = '立刻给我改掉：\n```ts\nconst x = "keep";\n```';
  assert.equal(sanitizeRewrittenOutput(withCode), withCode);
  for (const literal of ['"old.key" 改成 "new.key"', "'a' to 'b'", '“旧值” 改成 “新值”', '"unclosed']) {
    assert.equal(sanitizeRewrittenOutput(literal), literal);
  }
  assert.equal(sanitizeRewrittenOutput('“保留“内部”引号”'), '保留“内部”引号');
  assert.equal(sanitizeRewrittenOutput('"keep \\"x\\""'), 'keep \\"x\\"');
});

test('rewriter validates raw lengths before dispatch and preserves indentation', async () => {
  let calls = 0;
  const prompt = '    first\n  second\n';
  const provider = async function* (req: { userMessage: string }) {
    calls++;
    assert.ok(req.userMessage.includes('<user_prompt>\n' + prompt + '\n</user_prompt>'));
    yield 'ok';
  };
  await assert.rejects(streamXqcify(provider, { prompt: ' '.repeat(MAX_PROMPT_CHARS) + 'x' }), /prompt is too long/i);
  await assert.rejects(streamXqcify(provider, {
    prompt, previousAttempt: ' '.repeat(MAX_PREVIOUS_ATTEMPT_CHARS + 1),
  }), /previousAttempt/);
  await assert.rejects(streamXqcify(provider, {
    prompt: 'x'.repeat(MAX_PROMPT_CHARS), previousAttempt: 'y'.repeat(MAX_TOTAL_INPUT_CHARS - MAX_PROMPT_CHARS + 1),
  }), /total input/i);
  assert.equal(calls, 0);
  await streamXqcify(provider, { prompt, previousAttempt: 'y'.repeat(MAX_PREVIOUS_ATTEMPT_CHARS) });
  assert.equal(calls, 1);
});

test('streamXqcify streams chunks, preserves metadata, and enforces abort/empty validation', async () => {
  await assert.rejects(
    () =>
      streamXqcify(async function* () {
        yield 'unused';
      }, { prompt: '   ' }),
    /empty prompt/i,
  );

  const deltas: string[] = [];
  const result = await streamXqcify(
    async function* (req) {
      assert.match(req.userMessage, /login\.ts/);
      yield '警报拉响！！';
      yield '立刻把 `login.ts` 修干净！';
    },
    {
      prompt: '修复 `login.ts` 的报错',
      rng: () => 0,
      onDelta: (delta) => deltas.push(delta),
    },
  );

  assert.equal(result.language, 'zh');
  assert.equal(result.angleId, 'sweatshop-ceo');
  assert.deepEqual(deltas, ['警报拉响！！', '立刻把 `login.ts` 修干净！']);
  assert.equal(result.text, '警报拉响！！立刻把 `login.ts` 修干净！');

  const controller = new AbortController();
  controller.abort(new Error('user cancelled'));
  await assert.rejects(
    () =>
      streamXqcify(async function* () {
        yield 'should not run';
      }, { prompt: 'fix bug', signal: controller.signal }),
    /user cancelled/,
  );
});

test('computeBackspacePlan lands in the 700ms~1200ms adaptive window and accelerates', () => {
  const shortPlan = computeBackspacePlan('把提交按钮改成深蓝色');
  assert.ok(
    shortPlan.totalDurationMs >= 700 && shortPlan.totalDurationMs <= 1250,
    `short duration out of range: ${shortPlan.totalDurationMs}ms`,
  );
  assert.equal(shortPlan.steps.at(-1)?.targetLength, 0);

  const longText = '请帮我排查线上用户下单接口偶发 500 的根因并补充集成测试。'.repeat(8);
  const longPlan = computeBackspacePlan(longText);
  assert.ok(
    longPlan.totalDurationMs >= 850 && longPlan.totalDurationMs <= 1250,
    `long duration out of range: ${longPlan.totalDurationMs}ms`,
  );
  // First step removes fewer chars than the final step (accelerating curve).
  const firstDrop = longText.length - longPlan.steps[0]!.targetLength;
  const lastStepStart = longPlan.steps[longPlan.steps.length - 2]!.targetLength;
  const lastDrop = lastStepStart - longPlan.steps.at(-1)!.targetLength;
  assert.ok(lastDrop >= firstDrop, `Expected accelerating drop: first=${firstDrop}, last=${lastDrop}`);
});

class FakeClock implements TimerAdapter {
  private now = 0;
  private nextId = 1;
  private tasks = new Map<number, { at: number; fn: () => void }>();

  setTimeout(fn: () => void, ms: number): number {
    const id = this.nextId++;
    this.tasks.set(id, { at: this.now + ms, fn });
    return id;
  }

  clearTimeout(handle: unknown): void {
    this.tasks.delete(handle as number);
  }

  advance(ms: number): void {
    const target = this.now + ms;
    while (true) {
      let nextEntry: [number, { at: number; fn: () => void }] | undefined;
      for (const entry of this.tasks.entries()) {
        if (entry[1].at <= target && (!nextEntry || entry[1].at < nextEntry[1].at)) {
          nextEntry = entry;
        }
      }
      if (!nextEntry) break;
      this.tasks.delete(nextEntry[0]);
      this.now = nextEntry[1].at;
      nextEntry[1].fn();
    }
    this.now = target;
  }
}

test('PromptTransformAnimator wipes, streams typewriter output, and restores on cancel', async () => {
  const clock = new FakeClock();
  const history: string[] = [];
  const phases: string[] = [];

  const animator = new PromptTransformAnimator(
    '帮我修一下登录报错',
    {
      onUpdateDraft: (next) => history.push(next),
      onPhaseChange: (p) => phases.push(p),
    },
    clock,
  );

  animator.start();
  clock.advance(250); // Pause and first step have both elapsed
  assert.ok(history.length > 0 && history.at(-1)!.length < '帮我修一下登录报错'.length);

  // Early token arrives mid-erase; remaining wipe compresses and then types smoothly.
  animator.pushDelta('警报拉响！！');
  animator.pushDelta('立刻修登录！');
  const donePromise = animator.finish('警报拉响！！立刻修登录！');

  clock.advance(1000);
  await donePromise;

  assert.equal(history.at(-1), '警报拉响！！立刻修登录！');
  assert.ok(phases.includes('erasing'));
  assert.ok(phases.includes('typing'));
  assert.equal(phases.at(-1), 'done');

  // Verify cancel restores original draft losslessly.
  const cancelHistory: string[] = [];
  const cancelAnimator = new PromptTransformAnimator(
    '原稿绝对不能丢',
    { onUpdateDraft: (next) => cancelHistory.push(next) },
    clock,
  );
  cancelAnimator.start();
  clock.advance(300);
  assert.notEqual(cancelHistory.at(-1), '原稿绝对不能丢');
  cancelAnimator.cancel(true);
  assert.equal(cancelHistory.at(-1), '原稿绝对不能丢');
});

test('measured erase time includes the first delay, and early delta or finish reschedules at once', async () => {
  for (const text of ['一', '😀二', 'abc', 'abcd', '长'.repeat(12_000)]) {
    const plan = computeBackspacePlan(text);
    const clock = new FakeClock();
    const history: string[] = [];
    const animator = new PromptTransformAnimator(text, { onUpdateDraft: t => history.push(t) }, clock);
    animator.start();
    const first = plan.pauseMs + plan.steps[0]!.delayMs;
    clock.advance(first - 1);
    assert.equal(history.length, 0);
    clock.advance(1);
    assert.equal(history.length, 1);
    assert.ok(plan.totalDurationMs >= 700 && plan.totalDurationMs <= 1200);
    assert.equal(history.includes(''), first === plan.totalDurationMs);
    if (first < plan.totalDurationMs) {
      clock.advance(plan.totalDurationMs - first - 1);
      assert.ok(!history.includes(''));
      clock.advance(1);
    }
    assert.equal(history.at(-1), '');

    for (const finishOnly of [false, true]) {
      for (const arrival of [0, 220]) {
        const updates: string[] = [];
        const fast = new PromptTransformAnimator(text, { onUpdateDraft: t => updates.push(t) }, clock);
        fast.start();
        clock.advance(arrival);
        if (!finishOnly) fast.pushDelta('x');
        const completion = finishOnly ? fast.finish('ok') : undefined;
        clock.advance(35);
        if (!finishOnly) fast.pushDelta('y');
        clock.advance(85);
        assert.ok(updates.includes(''), 'must clear within 120ms of first arrival');
        if (completion) await completion;
        fast.cancel(false);
      }
    }
  }
});
