import type { Context } from '@deepseek-ai/cordis';

// dsh-llm already augments Cordis Context with the full llm service in llm-bridge.ts.
// Only describe the optional DSH services that are absent from our dependency graph.
export interface DshAgentDefaultModelLike {
  currentSelection(): {
    readonly provider: string;
    readonly model: string;
    readonly reasoningEffort?: string;
  };
}

export interface DshConnectionFetchRouteLike {
  readonly path: string;
  readonly methods: readonly ('GET' | 'HEAD' | 'POST')[];
  readonly requestBody: 'buffered' | 'streaming';
  readonly fetch: (request: Request) => Promise<Response>;
}

export interface DshConnectionLike {
  readonly fetch: {
    register(route: DshConnectionFetchRouteLike): () => Promise<void>;
  };
}

export interface DshCommandResultLike {
  readonly kind: 'success' | 'error';
  readonly text?: string;
}

export interface DshCommandInvocationLike {
  readonly rawInput: string;
  readonly signal: AbortSignal;
}

export interface DshCommandsLike {
  register(definition: {
    readonly name: string;
    readonly description: string;
    readonly input?: {
      readonly hint: string;
      readonly attachments?: boolean;
    };
    readonly handler: (
      invocation: DshCommandInvocationLike,
    ) => DshCommandResultLike | Promise<DshCommandResultLike>;
  }): () => void;
}

export type DshHostContext = Context & {
  agentDefaultModel?: DshAgentDefaultModelLike;
  connection?: DshConnectionLike;
  commands?: DshCommandsLike;
};
