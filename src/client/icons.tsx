import React from 'react';

export interface IconProps {
  readonly className?: string;
}

/** Crisp 16x16 flame-bolt icon for the primary xQcify button. */
export function XqcFlameIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M8.8 1.75c.25 1.85-.85 3.15-2.05 4.2-1.15 1-2.25 2.1-2.25 4.05A3.5 3.5 0 0 0 8 13.5a3.5 3.5 0 0 0 3.5-3.5c0-1.6-.75-2.95-1.55-3.95-.2.95-.75 1.55-1.45 1.8.45-1.35.95-3.3.3-6.1Z"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8 13.5c1.1 0 1.85-.8 1.85-1.85 0-.8-.45-1.45-1.1-1.95-.1.7-.55 1.15-1.15 1.35-.45.15-.75.6-.75 1.1 0 .75.5 1.35 1.15 1.35Z"
        fill="currentColor"
        opacity="0.28"
      />
    </svg>
  );
}

/** Crisp stop icon while streaming rewrite is in progress. */
export function XqcStopIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="8"
        cy="8"
        r="6.25"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeDasharray="24 8"
      />
      <rect x="5.6" y="5.6" width="4.8" height="4.8" rx="1.1" fill="currentColor" />
    </svg>
  );
}

/** Crisp reroll icon for trying a brand-new xQc persona angle. */
export function XqcRerollIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      className={className}
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M13.25 8a5.25 5.25 0 1 1-1.35-3.52"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M13.25 2.75v2.9h-2.9"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Crisp undo icon to restore the user's original prompt losslessly. */
export function XqcUndoIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      className={className}
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M5.75 3.75 2.75 6.5l3 2.75"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3.25 6.5h6.1a3.65 3.65 0 1 1 0 7.3H7"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
