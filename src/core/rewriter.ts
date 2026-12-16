import { detectPromptLanguage, type PromptLanguage } from './language.ts';
import {
  buildRewritePrompt,
  pickPersonaAngle,
  sanitizeRewrittenOutput,
  type PersonaAngleId,
} from './prompts.ts';

export interface TextStreamRequest {
  readonly system: string;
  readonly userMessage: string;
  readonly temperature: number;
  readonly signal?: AbortSignal;
}

export type TextStreamProvider = (request: TextStreamRequest) => AsyncIterable<string>;

export interface XqcifyRequest {
  readonly prompt: string;
  readonly previousAttempt?: string;
  readonly excludeAngleIds?: readonly PersonaAngleId[];
  readonly signal?: AbortSignal;
  readonly onDelta?: (delta: string, accumulated: string) => void;
  readonly rng?: () => number;
}

export interface XqcifyResult {
  readonly text: string;
  readonly language: PromptLanguage;
  readonly angleId: PersonaAngleId;
}

export const MAX_PROMPT_CHARS = 12_000;
export const MAX_PREVIOUS_ATTEMPT_CHARS = 12_000;
export const MAX_TOTAL_INPUT_CHARS = 20_000;

/** Count raw UTF-16 units before trimming so whitespace cannot bypass either budget. */
export function validateRewriteInput(prompt: unknown, previousAttempt?: unknown) {
  if (typeof prompt !== 'string' || prompt.trim().length === 0) {
    throw new Error('Cannot xqcify an empty prompt.');
  }
  if (prompt.length > MAX_PROMPT_CHARS) {
    throw new Error('Prompt is too long (max ' + MAX_PROMPT_CHARS + ' chars).');
  }
  if (previousAttempt !== undefined && typeof previousAttempt !== 'string') {
    throw new Error('previousAttempt must be a string.');
  }
  const previousLength = previousAttempt?.length ?? 0;
  if (previousLength > MAX_PREVIOUS_ATTEMPT_CHARS) {
    throw new Error('previousAttempt is too long (max ' + MAX_PREVIOUS_ATTEMPT_CHARS + ' chars).');
  }
  if (prompt.length + previousLength > MAX_TOTAL_INPUT_CHARS) {
    throw new Error('Total input is too long (max ' + MAX_TOTAL_INPUT_CHARS + ' chars).');
  }
  return { prompt, previousAttempt };
}

/**
 * Host-agnostic streaming prompt rewriter.
 * Calls a pure text-only stream provider (never an executable tool-calling agent).
 */
export async function streamXqcify(
  provider: TextStreamProvider,
  request: XqcifyRequest,
): Promise<XqcifyResult> {
  const { prompt: originalPrompt, previousAttempt } = validateRewriteInput(
    request.prompt, request.previousAttempt,
  );

  request.signal?.throwIfAborted();

  const language = detectPromptLanguage(originalPrompt);
  const angle = pickPersonaAngle(request.excludeAngleIds, request.rng);
  const payload = buildRewritePrompt({
    originalPrompt,
    language,
    angle,
    previousAttempt,
  });

  let accumulated = '';
  for await (const delta of provider({
    system: payload.system,
    userMessage: payload.userMessage,
    temperature: payload.temperature,
    signal: request.signal,
  })) {
    request.signal?.throwIfAborted();
    if (!delta) continue;
    accumulated += delta;
    request.onDelta?.(delta, accumulated);
  }

  request.signal?.throwIfAborted();

  const finalText = sanitizeRewrittenOutput(accumulated);
  if (finalText.length === 0) {
    throw new Error('Model returned an empty rewrite.');
  }

  return {
    text: finalText,
    language,
    angleId: angle.id,
  };
}
