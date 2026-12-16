declare module '@deepseek-ai/dsh-client-ui-primitives/client' {
  import type { ReactElement, JSX } from 'react';

  export type TooltipSide = 'top' | 'bottom' | 'left' | 'right';

  export function Tooltip(props: {
    label: string | (() => string);
    shortcutKeys?: readonly string[];
    side?: TooltipSide;
    align?: 'center' | 'end';
    delayMs?: number;
    focusDelayMs?: number;
    gap?: number;
    disabled?: boolean;
    portal?: boolean;
    maxWidth?: number;
    children: ReactElement;
  }): JSX.Element;
}
