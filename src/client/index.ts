import { XqcifyControls } from './XqcifyControls.tsx';
import type { SessionInput, SessionInputSnapshot } from './draft.ts';
import { XqcifySettingsSection } from './XqcifySettingsSection.tsx';
import { XQCIFY_CLIENT_CSS } from './styles.ts';

interface DshClientSessionBinding {
  readonly ctx: unknown;
}

interface DshClientContextLike {
  slots: {
    register(
      options: {
        name: string;
        id?: string;
        order?: number;
        label?: () => string;
        inject?: unknown;
      },
      component: unknown,
    ): () => void;
    inject(slotName: string, register: () => () => void): () => void;
  };
  conversation: {
    input: {
      for(actx: unknown): SessionInput;
    };
  };
  sessions: {
    binding(sessionId: string): DshClientSessionBinding | undefined;
  };
  locale: {
    getSnapshot(): { active: string };
  };
  effect(fn: () => (() => void) | void, label?: string): void;
}

export const name = 'dsh-xqcify';
export const inject = ['slots', 'conversation', 'sessions', 'locale'];

const EMPTY_INPUT_SNAPSHOT: SessionInputSnapshot = {
  draft: '',
  phase: 'plain',
};

const EMPTY_INPUT_STORE: SessionInput['state'] = {
  getSnapshot: () => EMPTY_INPUT_SNAPSHOT,
  subscribe: () => () => {},
};

function ensureClientStylesheet(): () => void {
  if (typeof document === 'undefined') return () => {};
  const existing = document.querySelector('style[data-dsh-xqcify-styles="true"]');
  if (existing) return () => {};

  const style = document.createElement('style');
  style.setAttribute('data-dsh-xqcify-styles', 'true');
  style.textContent = XQCIFY_CLIENT_CSS;
  document.head.appendChild(style);
  return () => {
    style.remove();
  };
}

export function apply(ctx: DshClientContextLike): void {
  ctx.effect(() => ensureClientStylesheet(), 'dsh-xqcify: styles');

  const getLocale = () => ctx.locale.getSnapshot().active;
  const resolveInput = (sessionId: string): SessionInput | undefined => {
    const binding = ctx.sessions.binding(sessionId);
    if (!binding) return undefined;
    try {
      return ctx.conversation.input.for(binding.ctx);
    } catch {
      return undefined;
    }
  };

  ctx.effect(() => {
    const disposeControls = ctx.slots.inject('conversation.input.right', () =>
      ctx.slots.register(
        {
          name: 'conversation.input.right',
          id: 'dsh-xqcify-controls',
          order: -20,
          inject: (sessionId: string) => {
            const input = resolveInput(sessionId);
            return {
              hooks: { inputState: input ? input.state : EMPTY_INPUT_STORE },
              input,
              getLocale,
            };
          },
        },
        XqcifyControls,
      ),
    );

    const disposeSettings = ctx.slots.inject('settings.section', () =>
      ctx.slots.register(
        {
          name: 'settings.section',
          id: 'xqcify',
          order: 95,
          label: () => 'xQcify',
          inject: () => ({ getLocale }),
        },
        XqcifySettingsSection,
      ),
    );

    return () => {
      disposeControls();
      disposeSettings();
    };
  }, 'dsh-xqcify: composer controls and advanced model settings');
}

export { XqcifyControls } from './XqcifyControls.tsx';
export { XqcifySettingsSection } from './XqcifySettingsSection.tsx';
