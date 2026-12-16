/**
 * Pure timing & animation choreography for the Web UI composer transformation:
 * 1. Brief 110ms anticipation pause while the background LLM request fires.
 * 2. 678ms~1080ms accelerating backspace wipe (slow initial taps so the eye
 *    clearly notices it furiously deleting, then key-repeat acceleration).
 *    If the first LLM token arrives early, gracefully compresses remaining wipe
 *    into <=120ms so streaming output starts immediately without collision.
 * 3. Smooth high-energy typewriter queue so bursty network chunks feel like
 *    rapid-fire live typing.
 */

export interface BackspaceStep {
  /** Remaining character length (in UTF-16 code units, snapped to grapheme/codepoint safe boundaries). */
  readonly targetLength: number;
  /** Delay in ms before applying this step. */
  readonly delayMs: number;
}

export interface BackspacePlan {
  readonly pauseMs: number;
  readonly totalDurationMs: number;
  readonly steps: readonly BackspaceStep[];
}

/** Split string into Unicode code-point units so emoji/surrogates never get torn in half. */
export function splitCodePoints(text: string): string[] {
  return Array.from(text);
}

/**
 * Compute an accelerating backspace schedule, including the initial pause in the total.
 */
export function computeBackspacePlan(text: string): BackspacePlan {
  const units = splitCodePoints(text);
  const count = units.length;
  if (count === 0) {
    return { pauseMs: 0, totalDurationMs: 0, steps: [] };
  }

  const pauseMs = 110;
  // Adaptive wipe budget: short prompts ~680ms, medium ~880ms, long capped at ~1080ms.
  const wipeDurationMs = Math.round(
    Math.min(1080, Math.max(660, 620 + Math.log2(count + 1) * 58)),
  );

  // Target ~18–26 visual ticks so both short and long text animate crisply.
  const tickCount = Math.min(count, Math.max(8, Math.min(26, Math.round(wipeDurationMs / 36))));

  const steps: BackspaceStep[] = [];
  let prevRemoved = 0;
  let prevElapsed = 0;

  for (let i = 1; i <= tickCount; i += 1) {
    const t = i / tickCount;
    // Ease-in quadratic: first ~250ms removes slowly (clear key-tap feel),
    // then accelerates rapidly like holding Backspace until empty.
    const progress = t * t * 0.82 + t * 0.18;
    const elapsed = Math.round(t * wipeDurationMs);
    const delayMs = Math.max(16, elapsed - prevElapsed);
    prevElapsed = elapsed;

    let removed = i === tickCount ? count : Math.floor(progress * count);
    if (removed <= prevRemoved && prevRemoved < count) {
      removed = Math.min(count, prevRemoved + 1);
    }
    prevRemoved = removed;

    const remainingUnits = count - removed;
    const remainingTextLength = units.slice(0, remainingUnits).join('').length;
    steps.push({ targetLength: remainingTextLength, delayMs });

    if (remainingUnits === 0) {
      break;
    }
  }

  const actualWipe = steps.reduce((sum, s) => sum + s.delayMs, 0);
  return {
    pauseMs,
    totalDurationMs: pauseMs + actualWipe,
    steps,
  };
}

export interface TimerAdapter {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

const DEFAULT_TIMERS: TimerAdapter = {
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: (handle) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export interface TransformAnimatorCallbacks {
  readonly onUpdateDraft: (nextText: string) => void;
  readonly onPhaseChange?: (phase: 'erasing' | 'waiting' | 'typing' | 'done') => void;
}

/**
 * Coordinates the accelerating backspace wipe + smooth streaming typewriter queue.
 * Guarantees deterministic cleanup and lets callers restore the original draft on abort/error.
 */
export class PromptTransformAnimator {
  private readonly original: string;
  private readonly callbacks: TransformAnimatorCallbacks;
  private readonly timers: TimerAdapter;

  private activeTimer: unknown = undefined;
  private phase: 'idle' | 'erasing' | 'waiting' | 'typing' | 'done' | 'cancelled' = 'idle';
  private accelerated = false;
  private currentText: string;

  private pendingQueue: string[] = [];
  private streamFinished = false;
  private typedText = '';
  private resolveDone?: () => void;
  private donePromise: Promise<void>;

  constructor(
    originalText: string,
    callbacks: TransformAnimatorCallbacks,
    timers: TimerAdapter = DEFAULT_TIMERS,
  ) {
    this.original = originalText;
    this.currentText = originalText;
    this.callbacks = callbacks;
    this.timers = timers;
    this.donePromise = new Promise<void>((resolve) => {
      this.resolveDone = resolve;
    });
  }

  start(): void {
    if (this.phase !== 'idle') return;
    const plan = computeBackspacePlan(this.original);
    if (plan.steps.length === 0) {
      this.enterWaitingOrTyping();
      return;
    }

    this.phase = 'erasing';
    this.callbacks.onPhaseChange?.('erasing');

    const runStep = (index: number) => {
      if (this.phase !== 'erasing' || this.accelerated) return;
      const step = plan.steps[index]!;
      this.currentText = this.original.slice(0, step.targetLength);
      this.callbacks.onUpdateDraft(this.currentText);
      if (this.accelerated) return;
      const nextStep = plan.steps[index + 1];
      if (!nextStep) {
        this.enterWaitingOrTyping();
        return;
      }
      this.schedule(() => runStep(index + 1), nextStep.delayMs);
    };

    this.schedule(() => runStep(0), plan.pauseMs + plan.steps[0]!.delayMs);
  }

  private accelerateErase(): void {
    // Replace the current timer immediately. Later chunks must never extend this deadline.
    if (this.accelerated) return;
    this.accelerated = true;
    const remaining = splitCodePoints(this.currentText);
    const clear = () => {
      this.currentText = '';
      this.callbacks.onUpdateDraft('');
      this.enterWaitingOrTyping();
    };
    if (remaining.length <= 1) {
      this.schedule(clear, 40);
    } else {
      this.schedule(() => {
        this.currentText = remaining.slice(0, Math.floor(remaining.length / 2)).join('');
        this.callbacks.onUpdateDraft(this.currentText);
        this.schedule(clear, 45);
      }, 45);
    }
  }

  /** Push streamed delta text from the LLM. Safe to call during erasing or typing. */
  pushDelta(delta: string): void {
    if (this.phase === 'cancelled' || this.phase === 'done' || !delta) return;
    this.pendingQueue.push(...splitCodePoints(delta));
    if (this.phase === 'erasing') {
      this.accelerateErase();
    } else if (this.phase === 'waiting') {
      this.startTypingLoop();
    }
  }

  /** Mark the LLM stream as complete and wait until all queued characters finish typing. */
  finish(finalSanitizedText?: string): Promise<void> {
    if (this.phase === 'cancelled') return Promise.resolve();
    this.streamFinished = true;
    if (this.phase === 'erasing') {
      this.accelerateErase();
    } else if (this.phase === 'waiting') {
      this.startTypingLoop();
    }
    return this.donePromise.then(() => {
      if (
        this.phase === 'done' &&
        finalSanitizedText !== undefined &&
        finalSanitizedText !== this.typedText
      ) {
        this.typedText = finalSanitizedText;
        this.currentText = finalSanitizedText;
        this.callbacks.onUpdateDraft(finalSanitizedText);
      }
    });
  }

  /** Abort animation and optionally restore original text immediately. */
  cancel(restoreOriginal = true): void {
    if (this.phase === 'cancelled') return;
    this.phase = 'cancelled';
    this.clearScheduled();
    this.pendingQueue = [];
    if (restoreOriginal) {
      this.currentText = this.original;
      this.callbacks.onUpdateDraft(this.original);
    }
    this.resolveDone?.();
  }

  private enterWaitingOrTyping(): void {
    if (this.phase === 'cancelled') return;
    if (this.pendingQueue.length > 0 || this.streamFinished) {
      this.startTypingLoop();
    } else {
      this.phase = 'waiting';
      this.callbacks.onPhaseChange?.('waiting');
    }
  }

  private startTypingLoop(): void {
    if (this.phase === 'cancelled' || this.phase === 'typing' || this.phase === 'done') return;
    this.phase = 'typing';
    this.callbacks.onPhaseChange?.('typing');

    const pump = () => {
      if (this.phase !== 'typing') return;

      const backlog = this.pendingQueue.length;
      if (backlog === 0) {
        if (this.streamFinished) {
          this.phase = 'done';
          this.callbacks.onPhaseChange?.('done');
          this.resolveDone?.();
        } else {
          this.phase = 'waiting';
          this.callbacks.onPhaseChange?.('waiting');
        }
        return;
      }

      // Adaptive burst size: smooth rapid-fire typing when small, catches up fast when buffered.
      const chunkSize =
        backlog > 60 ? Math.ceil(backlog / 8) : backlog > 24 ? 4 : backlog > 10 ? 2 : 1;
      const batch = this.pendingQueue.splice(0, chunkSize).join('');
      this.typedText += batch;
      this.currentText = this.typedText;
      this.callbacks.onUpdateDraft(this.typedText);

      const delayMs = this.streamFinished && backlog > 30 ? 10 : 16;
      this.schedule(pump, delayMs);
    };

    pump();
  }

  private schedule(fn: () => void, ms: number): void {
    if (this.phase === 'cancelled') return;
    this.clearScheduled();
    this.activeTimer = this.timers.setTimeout(() => {
      this.activeTimer = undefined;
      fn();
    }, ms);
  }

  private clearScheduled(): void {
    if (this.activeTimer !== undefined) {
      this.timers.clearTimeout(this.activeTimer);
      this.activeTimer = undefined;
    }
  }
}
