import { isPersonaAngleId, type PersonaAngleId, type PromptLanguage } from '../core/index.ts';

export const XQCIFY_STREAM_PATH = '/api/xqcify/stream';
export const XQCIFY_MODELS_PATH = '/api/xqcify/models';
export const XQCIFY_CONFIG_PATH = '/api/xqcify/config';

export interface XqcifyModelRoute {
  readonly provider: string;
  readonly model: string;
}

export interface XqcifyAvailableModel {
  readonly provider: string;
  readonly providerName: string;
  readonly model: string;
  readonly modelName: string;
}

export interface XqcifyModelsResponse {
  readonly defaultRoute: XqcifyModelRoute | null;
  readonly customRoute: XqcifyModelRoute | null;
  readonly effectiveRoute: XqcifyModelRoute | null;
  readonly models: readonly XqcifyAvailableModel[];
}

export interface XqcifyStreamRequestBody {
  readonly prompt: string;
  readonly previousAttempt?: string;
  readonly excludeAngleIds?: readonly PersonaAngleId[];
  readonly provider?: string;
  readonly model?: string;
}

export type XqcifyConfigRequestBody = XqcifyModelRoute | { readonly provider: null; readonly model: null };

export type XqcifySseEvent =
  | {
      readonly event: 'meta';
      readonly data: {
        readonly language: PromptLanguage;
        readonly angleId: PersonaAngleId;
        readonly provider: string;
        readonly model: string;
      };
    }
  | {
      readonly event: 'delta';
      readonly data: {
        readonly text: string;
      };
    }
  | {
      readonly event: 'done';
      readonly data: {
        readonly text: string;
        readonly language: PromptLanguage;
        readonly angleId: PersonaAngleId;
        readonly provider: string;
        readonly model: string;
      };
    }
  | {
      readonly event: 'error';
      readonly data: {
        readonly message: string;
      };
    };

export function encodeSseEvent(payload: XqcifySseEvent): string {
  return `event: ${payload.event}\ndata: ${JSON.stringify(payload.data)}\n\n`;
}

function parseEvent(event: string, data: unknown): XqcifySseEvent {
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const { text, message, language, angleId, provider, model } = data as Record<string, unknown>;
    if (event === 'delta' && typeof text === 'string') return { event, data: { text } };
    if (event === 'error' && typeof message === 'string' && message.trim()) {
      return { event, data: { message } };
    }
    if ((language === 'zh' || language === 'en') && isPersonaAngleId(angleId)
        && typeof provider === 'string' && provider.trim() && typeof model === 'string' && model.trim()) {
      const meta = { language, angleId, provider, model } as const;
      if (event === 'meta') return { event, data: meta };
      if (event === 'done' && typeof text === 'string' && text.trim()) {
        return { event, data: { ...meta, text } };
      }
    }
  }
  throw new Error(`Invalid SSE ${event} payload.`);
}

/**
 * Incrementally parse text/event-stream blocks into typed XqcifySseEvent objects.
 */
export function createSseParser(onEvent: (event: XqcifySseEvent) => void): {
  push(chunk: string): void;
  flush(): void;
} {
  let buffer = '';
  let terminal = false;

  const dispatchBlock = (rawBlock: string) => {
    const block = rawBlock.trim();
    if (!block || terminal) return;

    let eventName = 'message';
    const dataLines: string[] = [];

    for (const rawLine of block.split(/\r?\n/)) {
      if (rawLine.startsWith(':')) continue;
      if (rawLine.startsWith('event:')) {
        eventName = rawLine.slice(6).trim();
      } else if (rawLine.startsWith('data:')) {
        dataLines.push(rawLine.slice(5).trimStart());
      }
    }

    if (dataLines.length === 0 && eventName === 'message') return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(dataLines.join('\n'));
    } catch {
      throw new Error(`Invalid JSON in SSE ${eventName} frame.`);
    }
    const event = parseEvent(eventName, parsed);
    terminal = event.event === 'done' || event.event === 'error';
    onEvent(event);
  };

  return {
    push(chunk: string) {
      buffer += chunk;
      const parts = buffer.split(/\r?\n\r?\n/);
      buffer = parts.pop() ?? '';
      for (const part of parts) {
        dispatchBlock(part);
      }
    },
    flush() {
      if (buffer.trim().length > 0) {
        dispatchBlock(buffer);
      }
      buffer = '';
    },
  };
}
