import React, { useLayoutEffect, useRef, useState } from 'react';
import { Tooltip } from '@deepseek-ai/dsh-client-ui-primitives/client';
import { PromptTransformAnimator, type PersonaAngleId } from '../core/index.ts';
import { requestXqcifyStream } from './api.ts';
import {
  canRewrite, hasReferences, requireDraftText, watchDraft,
  type SessionInput, type SessionInputSnapshot,
} from './draft.ts';
import { resolveClientCopy } from './i18n.ts';
import { XqcFlameIcon, XqcRerollIcon, XqcStopIcon, XqcUndoIcon } from './icons.tsx';

export type { SessionInputSnapshot } from './draft.ts';

export interface XqcifyControlsProps {
  readonly sessionId: string;
  readonly useInputState: <T>(selector: (state: SessionInputSnapshot) => T) => T;
  readonly input?: SessionInput;
  readonly getLocale?: () => string | undefined;
}

interface TransformMemory {
  readonly originalDraft: string;
  readonly lastResult: string;
  readonly lastRev?: number;
  readonly usedAngles: readonly PersonaAngleId[];
}

type RunPhase = 'idle' | 'erasing' | 'waiting' | 'typing';

export function XqcifyControls({
  sessionId, useInputState, input, getLocale,
}: XqcifyControlsProps): React.JSX.Element {
  const snapshot = useInputState(state => state);
  const [runPhase, setRunPhase] = useState<RunPhase>('idle');
  const [memory, setMemory] = useState<TransformMemory | null>(null);
  const runIdRef = useRef(0);
  const activeRef = useRef<{ cancel: (restore: boolean, leaving?: boolean) => void } | null>(null);
  const copy = resolveClientCopy(getLocale?.());
  const isBusy = runPhase !== 'idle';
  const structured = hasReferences(input, snapshot);
  const isInputLocked = !input || !canRewrite(input, snapshot);
  const empty = snapshot.draft.trim().length === 0;

  useLayoutEffect(() => {
    setMemory(null);
    setRunPhase('idle');
    return () => {
      // The closure owns the original input handle, even if the same id was rebound.
      activeRef.current?.cancel(true, true);
    };
  }, [sessionId, input]);

  const matchesResult = (state: SessionInputSnapshot) =>
    memory !== null && state.draft === memory.lastResult && state.draftRev === memory.lastRev;
  const resultCurrent = matchesResult(snapshot) && !isInputLocked;
  useLayoutEffect(() => {
    if (memory && !resultCurrent) setMemory(null);
  }, [memory, resultCurrent]);

  async function runTransform(mode: 'transform' | 'reroll') {
    if (activeRef.current || !input) return;
    const live = input.state.getSnapshot();
    if (!canRewrite(input, live) || !live.draft.trim()) return;
    if (mode === 'reroll' && !matchesResult(live)) return;
    const prior = mode === 'reroll' ? memory : null;
    const sourceOriginal = prior?.originalDraft ?? live.draft;
    const id = ++runIdRef.current;
    const current = () => id === runIdRef.current;
    const controller = new AbortController();

    const cancel = (restore: boolean, leaving = false) => {
      if (!current()) return;
      ++runIdRef.current;
      activeRef.current = null;
      draft.unsubscribe();
      animator.cancel(false);
      controller.abort();
      if (restore && draft.owns() && input.state.getSnapshot().draft !== sourceOriginal) {
        input.setDraft(sourceOriginal);
      }
      if (!leaving) {
        setMemory(null);
        setRunPhase('idle');
      }
    };

    const draft = watchDraft(input, () => cancel(false));
    const animator = new PromptTransformAnimator(live.draft, {
      onUpdateDraft: text => {
        if (current()) draft.write(text);
      },
      onPhaseChange: phase => {
        if (current() && phase !== 'done') setRunPhase(phase);
      },
    });
    activeRef.current = { cancel };
    setMemory(null);

    try {
      animator.start();
      const result = await requestXqcifyStream(
        { prompt: sourceOriginal, previousAttempt: prior?.lastResult, excludeAngleIds: prior?.usedAngles },
        { onDelta: delta => { if (current()) animator.pushDelta(requireDraftText(delta)); } },
        controller.signal,
      );
      if (!current()) return;
      if (!draft.owns()) return cancel(false);
      await animator.finish(requireDraftText(result.text));
      if (!current()) return;
      if (!draft.owns()) return cancel(false);
      const angles = prior?.usedAngles ?? [];
      setMemory({
        originalDraft: sourceOriginal,
        lastResult: result.text,
        lastRev: input.state.getSnapshot().draftRev,
        usedAngles: angles.includes(result.angleId) ? [result.angleId] : [...angles, result.angleId],
      });
      input.focus();
    } catch (error) {
      if (!current()) return;
      if (!draft.owns()) return cancel(false);
      const message = error instanceof Error ? error.message : String(error);
      cancel(true);
      input.notify('error', copy.errorPrefix + message);
    } finally {
      if (current()) {
        draft.unsubscribe();
        activeRef.current = null;
        setRunPhase('idle');
      }
    }
  }

  function handleRestore() {
    if (activeRef.current || !memory || !input) return;
    const live = input.state.getSnapshot();
    if (!canRewrite(input, live) || !matchesResult(live)) return;
    input.setDraft(memory.originalDraft);
    setMemory(null);
    input.focus();
  }

  function handlePrimaryClick() {
    if (activeRef.current) {
      activeRef.current.cancel(true);
      input?.focus();
    } else {
      void runTransform('transform');
    }
  }

  const primaryDisabled = !isBusy && (isInputLocked || empty);
  const showSecondary = !isBusy && resultCurrent;
  const primaryLabel = isBusy ? copy.transformBusy
    : structured ? copy.transformStructured
    : empty ? copy.transformEmpty : copy.transformIdle;

  return (
    <div className="dsh-xqcify-group" data-phase={runPhase}>
      {showSecondary && (
        <>
          <Tooltip label={copy.restore} side="top" portal delayMs={180}>
            <button
              type="button"
              className="dsh-xqcify-btn dsh-xqcify-btn-secondary"
              aria-label={copy.restore}
              onClick={handleRestore}
              disabled={isInputLocked}
            >
              <XqcUndoIcon />
            </button>
          </Tooltip>

          <Tooltip label={copy.reroll} side="top" portal delayMs={180}>
            <button
              type="button"
              className="dsh-xqcify-btn dsh-xqcify-btn-secondary"
              aria-label={copy.reroll}
              onClick={() => void runTransform('reroll')}
              disabled={isInputLocked}
            >
              <XqcRerollIcon />
            </button>
          </Tooltip>
        </>
      )}

      <Tooltip label={primaryLabel} side="top" portal delayMs={180}>
        <span className="dsh-xqcify-anchor" tabIndex={structured ? 0 : undefined}>
          <button
            type="button"
            className={`dsh-xqcify-btn dsh-xqcify-btn-primary${isBusy ? ' dsh-xqcify-btn-busy' : ''}${showSecondary ? ' dsh-xqcify-btn-active' : ''}`}
            aria-label={primaryLabel}
            aria-busy={isBusy}
            disabled={primaryDisabled}
            onClick={handlePrimaryClick}
          >
            {isBusy ? <XqcStopIcon className="dsh-xqcify-spin" /> : <XqcFlameIcon />}
          </button>
        </span>
      </Tooltip>
    </div>
  );
}
