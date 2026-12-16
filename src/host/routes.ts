import { normalizeAngleIds, streamXqcify, validateRewriteInput } from '../core/index.ts';
import {
  XQCIFY_CONFIG_PATH,
  XQCIFY_MODELS_PATH,
  XQCIFY_STREAM_PATH,
  encodeSseEvent,
  type XqcifyModelsResponse,
} from '../shared/protocol.ts';
import type { XqcifyModelConfigStore, XqcifyPluginConfig } from './config-store.ts';
import {
  createDshLlmProvider,
  getDefaultModelRoute,
  listAvailableModels,
  resolveEffectiveRoute,
} from './llm-bridge.ts';
import type { DshConnectionLike, DshHostContext } from './types.ts';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

async function buildModelsSnapshot(
  ctx: DshHostContext,
  store: XqcifyModelConfigStore,
): Promise<XqcifyModelsResponse> {
  const defaultRoute = getDefaultModelRoute(ctx);
  const customRoute = store.getOverride();
  const effectiveRoute = customRoute ?? defaultRoute;
  const models = await listAvailableModels(ctx);
  return {
    defaultRoute,
    customRoute,
    effectiveRoute,
    models,
  };
}

async function readObject(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json();
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new Error('Expected a JSON object.');
  }
  return body as Record<string, unknown>;
}

function parseConfig(body: Record<string, unknown>) {
  const { provider, model } = body;
  if (Object.keys(body).length === 2) {
    if (provider === null && model === null) return { provider, model };
    if (typeof provider === 'string' && provider.trim() && typeof model === 'string' && model.trim()) {
      return { provider, model };
    }
  }
  throw new Error('Send both provider and model as nonempty strings, or both as null to reset.');
}

/**
 * Mount authenticated Host HTTP routes under `/api/xqcify/*` via DSH Connection Fetch registry.
 */
export function registerXqcifyRoutes(
  ctx: DshHostContext,
  connection: DshConnectionLike,
  store: XqcifyModelConfigStore,
  pluginConfig: XqcifyPluginConfig,
): () => void {
  const disposers: Array<() => Promise<void>> = [];

  disposers.push(
    connection.fetch.register({
      path: XQCIFY_MODELS_PATH,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async () => jsonResponse(await buildModelsSnapshot(ctx, store)),
    }),
  );

  disposers.push(
    connection.fetch.register({
      path: XQCIFY_CONFIG_PATH,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        let config;
        try {
          config = parseConfig(await readObject(request));
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          return jsonResponse({ error: message }, 400);
        }
        try {
          store.setOverride(config.provider, config.model);
        } catch {
          return jsonResponse({ error: 'Unable to save the model configuration. Check file permissions.' }, 500);
        }
        return jsonResponse(await buildModelsSnapshot(ctx, store));
      },
    }),
  );

  disposers.push(
    connection.fetch.register({
      path: XQCIFY_STREAM_PATH,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        let input;
        let excludeAngleIds;
        let route;
        try {
          const body = await readObject(request);
          input = validateRewriteInput(body.prompt, body.previousAttempt);
          excludeAngleIds = normalizeAngleIds(body.excludeAngleIds);
          if (body.provider === undefined && body.model === undefined) {
            route = await resolveEffectiveRoute(ctx, store);
          } else {
            const explicit = parseConfig({ provider: body.provider, model: body.model });
            if (!explicit.provider) throw new Error('Expected a provider and model override.');
            route = await resolveEffectiveRoute(ctx, store, explicit);
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          return jsonResponse({ error: message }, 400);
        }

        const encoder = new TextEncoder();
        const abortController = new AbortController();
        const forwardAbort = () => abortController.abort(request.signal.reason);
        if (request.signal.aborted) {
          abortController.abort(request.signal.reason);
        } else {
          request.signal.addEventListener('abort', forwardAbort, { once: true });
        }

        const stream = new ReadableStream<Uint8Array>({
          async start(controller) {
            const send = (payload: Parameters<typeof encodeSseEvent>[0]) => {
              if (abortController.signal.aborted) return;
              controller.enqueue(encoder.encode(encodeSseEvent(payload)));
            };

            try {
              const provider = createDshLlmProvider({
                ctx,
                route,
                maxOutputTokens: pluginConfig.maxOutputTokens,
                timeoutMs: pluginConfig.timeoutMs,
              });

              const result = await streamXqcify(provider, {
                ...input,
                excludeAngleIds,
                signal: abortController.signal,
                onDelta: (text) => send({ event: 'delta', data: { text } }),
              });

              send({
                event: 'meta',
                data: {
                  language: result.language,
                  angleId: result.angleId,
                  provider: route.provider,
                  model: route.model,
                },
              });

              send({
                event: 'done',
                data: {
                  text: result.text,
                  language: result.language,
                  angleId: result.angleId,
                  provider: route.provider,
                  model: route.model,
                },
              });
            } catch (error) {
              if (!abortController.signal.aborted) {
                const message = error instanceof Error ? error.message : String(error);
                send({ event: 'error', data: { message } });
              }
            } finally {
              request.signal.removeEventListener('abort', forwardAbort);
              try {
                controller.close();
              } catch {
                // Already closed or cancelled by client.
              }
            }
          },
          cancel() {
            abortController.abort(new Error('Client disconnected'));
          },
        });

        return new Response(stream, {
          status: 200,
          headers: {
            'content-type': 'text/event-stream; charset=utf-8',
            'cache-control': 'no-cache, no-transform',
            'x-accel-buffering': 'no',
          },
        });
      },
    }),
  );

  return () => {
    for (const dispose of disposers) {
      void dispose();
    }
  };
}
