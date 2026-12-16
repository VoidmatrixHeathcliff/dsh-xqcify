import { createUserMessage } from '@deepseek-ai/dsh-llm';
import type { LlmResolvedModelInfo } from '@deepseek-ai/dsh-llm';
import type { TextStreamProvider } from '../core/index.ts';
import type { XqcifyAvailableModel, XqcifyModelRoute } from '../shared/protocol.ts';
import type { DshAgentDefaultModelLike, DshHostContext } from './types.ts';
import type { XqcifyModelConfigStore } from './config-store.ts';

function readDefaultModelService(ctx: DshHostContext): DshAgentDefaultModelLike | undefined {
  if (typeof ctx.get === 'function') {
    return ctx.get('agentDefaultModel') as DshAgentDefaultModelLike | undefined;
  }
  return ctx.agentDefaultModel;
}

export function getDefaultModelRoute(ctx: DshHostContext): XqcifyModelRoute | null {
  try {
    const svc = readDefaultModelService(ctx);
    const sel = svc?.currentSelection();
    if (sel?.provider?.trim() && sel.model?.trim()) {
      const provider = sel.provider.trim();
      // rc.3 lists every registered provider, but its model catalog can be incomplete.
      const registered = ctx.llm.listProviders?.();
      if (registered && !registered.some(item => item.id === provider)) return null;
      return { provider, model: sel.model.trim() };
    }
  } catch {
    // An unavailable selection cannot authorize a different provider.
  }
  return null;
}

export async function listAvailableModels(ctx: DshHostContext): Promise<XqcifyAvailableModel[]> {
  const providers = ctx.llm.listProviders?.() ?? [];
  const models: XqcifyAvailableModel[] = [];

  for (const p of providers) {
    if (!p?.id) continue;
    try {
      const rawModels = (await ctx.llm.listModels?.(p.id)) ?? [];
      for (const m of rawModels) {
        if (!m?.id) continue;
        models.push({
          provider: p.id,
          providerName: p.name || p.id,
          model: m.id,
          modelName: m.name || m.id,
        });
      }
    } catch {
      // Ignore individual provider discovery failures so other providers remain selectable.
    }
  }
  return models;
}

export async function resolveEffectiveRoute(
  ctx: DshHostContext,
  store: XqcifyModelConfigStore,
  explicit?: { provider?: string; model?: string },
): Promise<XqcifyModelRoute> {
  const expProvider = explicit?.provider?.trim();
  const expModel = explicit?.model?.trim();
  if (expProvider && expModel) {
    return { provider: expProvider, model: expModel };
  }
  if (expProvider || expModel) {
    throw new Error('A model override requires both provider and model.');
  }

  const custom = store.getOverride();
  if (custom) {
    return custom;
  }

  const defaultRoute = getDefaultModelRoute(ctx);
  if (defaultRoute) {
    return defaultRoute;
  }

  throw new Error(
    'No available LLM route found in DeepSeek Harness. Configure a default model or set a custom provider/model in dsh-xqcify settings.',
  );
}

/**
 * Pick the fastest / lowest-latency reasoning effort when a model exposes selectable reasoning levels,
 * because prompt style rewriting should return its first token as quickly as possible.
 */
function selectFastReasoningEffort(model: LlmResolvedModelInfo) {
  for (const preferred of ['none', 'off', 'minimal', 'low']) {
    const effort = model.reasoning?.efforts.find(({ id }) => id === preferred);
    if (effort) return effort.id;
  }
  return undefined;
}

export interface CreateDshProviderOptions {
  readonly ctx: DshHostContext;
  readonly route: XqcifyModelRoute;
  readonly maxOutputTokens: number;
  readonly timeoutMs: number;
}

/**
 * Create a pure text-only streaming provider backed by DSH's `ctx.llm`.
 * Explicitly sends NO tool schemas and does NOT enter any Agent Loop.
 */
export function createDshLlmProvider(options: CreateDshProviderOptions): TextStreamProvider {
  const { ctx, route, maxOutputTokens, timeoutMs } = options;

  return async function* (request) {
    const timeoutController = new AbortController();
    const timer = setTimeout(() => {
      timeoutController.abort(new Error(`dsh-xqcify request timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    const onExternalAbort = () => {
      timeoutController.abort(request.signal?.reason ?? new Error('Aborted'));
    };

    if (request.signal) {
      if (request.signal.aborted) {
        clearTimeout(timer);
        request.signal.throwIfAborted();
      }
      request.signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      const prepared = await ctx.llm.prepareCall(
        {
          provider: route.provider,
          model: route.model,
          maxTokens: maxOutputTokens,
          temperature: request.temperature,
        },
        timeoutController.signal,
        (controls, model) => {
          const fastEffort = selectFastReasoningEffort(model);
          return fastEffort === undefined
            ? controls
            : { ...controls, reasoningEffort: fastEffort };
        },
      );

      const userMsg = createUserMessage({
        content: [{ type: 'text', text: request.userMessage }],
        source: { kind: 'user' },
      });

      const stream = prepared.stream({
        ...prepared.config,
        messages: [userMsg],
        system: request.system,
        signal: timeoutController.signal,
      });

      let stopped = false;
      for await (const chunk of stream) {
        timeoutController.signal.throwIfAborted();
        if (stopped) throw new Error('Unexpected LLM data after finish.');
        if (chunk.type === 'text-delta') {
          if (chunk.text) yield chunk.text;
        } else if (chunk.type === 'finish') {
          const reason = chunk.reason;
          if (reason.kind === 'max-tokens') {
            throw new Error('Rewrite truncated (max-tokens). Increase maxOutputTokens or shorten the prompt.');
          }
          if (reason.kind !== 'stop') {
            const detail = 'failure' in reason ? reason.failure?.message : undefined;
            throw new Error(`Rewrite interrupted (${reason.kind})${detail ? ': ' + detail : '.'}`);
          }
          stopped = true;
        }
      }
      timeoutController.signal.throwIfAborted();
      if (!stopped) throw new Error('Rewrite interrupted: stream ended without a finish event.');
    } finally {
      clearTimeout(timer);
      request.signal?.removeEventListener('abort', onExternalAbort);
    }
  };
}
