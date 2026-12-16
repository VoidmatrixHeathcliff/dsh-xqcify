export interface SessionInputSnapshot {
  readonly draft: string;
  readonly draftRev?: number;
  readonly phase: 'plain' | 'adjudicating' | 'claimed' | 'submitting' | 'sending';
  readonly occurrences?: readonly unknown[];
  readonly quotes?: readonly unknown[];
}

export interface SessionInput {
  readonly state: {
    getSnapshot(): SessionInputSnapshot;
    subscribe(listener: () => void): () => void;
  };
  // In rc.3 the input shell exposes atomic quotes on its semantic document only.
  readonly draftSnapshot?: {
    readonly references?: readonly unknown[];
    readonly quotes?: readonly unknown[];
    readonly command?: unknown;
  };
  setDraft(text: string): void;
  focus(): void;
  notify(level: 'info' | 'error', text: string): void;
}

export function hasReferences(input: SessionInput | undefined, state: SessionInputSnapshot): boolean {
  const doc = input?.draftSnapshot;
  return Boolean(state.occurrences?.length || state.quotes?.length || doc?.references?.length || doc?.quotes?.length);
}

export function canRewrite(input: SessionInput, state: SessionInputSnapshot): boolean {
  return state.phase === 'plain' && !input.draftSnapshot?.command && !hasReferences(input, state);
}

/** rc.3 strips reserved chip markers in setDraft. Reject them before a lossy write. */
export function requireDraftText(text: string): string {
  if (/[\uE100-\uE11D\uFFFC]/u.test(text)) {
    throw new Error('The rewrite contains a reserved editor placeholder.');
  }
  return text;
}

/** Track exactly one session's editor through synchronous rc.3 setDraft commits. */
export function watchDraft(input: SessionInput, onLost: () => void) {
  const initial = input.state.getSnapshot();
  let expectedText = initial.draft;
  let expectedRev = initial.draftRev;
  let writing = false;

  const owns = () => {
    const live = input.state.getSnapshot();
    return canRewrite(input, live) && live.draft === expectedText && live.draftRev === expectedRev;
  };

  const unsubscribe = input.state.subscribe(() => {
    if (!writing && !owns()) onLost();
  });

  function write(text: string): void {
    if (!owns()) return onLost();
    if (text === expectedText) return;
    // The state subscription can run inside setDraft. Verify its actual commit before
    // accepting the new revision, including any intervening edit back to the same text.
    writing = true;
    try {
      input.setDraft(text);
    } finally {
      writing = false;
    }
    expectedText = text;
    if (expectedRev !== undefined) expectedRev++;
    if (!owns()) onLost();
  }

  return { owns, write, unsubscribe };
}
