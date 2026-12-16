/**
 * Scoped stylesheet built exclusively on DeepSeek Harness `--dsw-*` design tokens
 * so light/dark themes and native composer spacing look completely seamless.
 */
export const XQCIFY_CLIENT_CSS = `
.dsh-xqcify-group {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex: none;
}

.dsh-xqcify-anchor {
  display: inline-flex;
}

.dsh-xqcify-anchor > button:disabled {
  pointer-events: none;
}

.dsh-xqcify-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary, #71717a);
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, transform 140ms ease, opacity 140ms ease;
}

@media (hover: hover) {
  .dsh-xqcify-btn:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.14));
    color: var(--dsw-alias-label-primary, currentColor);
  }
  .dsh-xqcify-btn-primary:hover:not(:disabled) {
    color: var(--dsw-alias-state-error-primary, #f97316);
    transform: scale(1.05);
  }
}

.dsh-xqcify-btn:active:not(:disabled) {
  transform: scale(0.95);
}

.dsh-xqcify-btn:disabled {
  opacity: 0.36;
  cursor: default;
}

.dsh-xqcify-btn-active {
  color: var(--dsw-alias-state-error-primary, #f97316);
}

.dsh-xqcify-btn-busy {
  color: var(--dsw-alias-state-error-primary, #ef4444);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #ef4444) 12%, transparent);
  animation: dsh-xqcify-pulse 1.1s ease-in-out infinite;
}

.dsh-xqcify-btn-secondary {
  width: 26px;
  height: 26px;
  animation: dsh-xqcify-pop-in 160ms ease-out;
}

.dsh-xqcify-spin {
  animation: dsh-xqcify-rotate 1.4s linear infinite;
}

@keyframes dsh-xqcify-rotate {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

@keyframes dsh-xqcify-pulse {
  0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--dsw-alias-state-error-primary, #ef4444) 30%, transparent); }
  50% { box-shadow: 0 0 0 4px transparent; }
}

@keyframes dsh-xqcify-pop-in {
  from { opacity: 0; transform: scale(0.84) translateX(4px); }
  to { opacity: 1; transform: scale(1) translateX(0); }
}

/* Settings section */
.dsh-xqcify-settings {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 640px;
}

.dsh-xqcify-settings-header {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.dsh-xqcify-settings-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary, inherit);
}

.dsh-xqcify-settings-sub,
.dsh-xqcify-settings-hint,
.dsh-xqcify-cli-hint {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--dsw-alias-label-tertiary, #71717a);
}

.dsh-xqcify-card {
  display: flex;
  flex-direction: column;
  padding: 4px 16px 14px;
  border-radius: var(--dsw-radius-md, 10px);
  background: var(--dsw-alias-bg-module-platform, rgba(128, 128, 128, 0.08));
}

.dsh-xqcify-radio-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 0;
  cursor: pointer;
}

.dsh-xqcify-radio-row input {
  margin-top: 3px;
}

.dsh-xqcify-radio-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.dsh-xqcify-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary, inherit);
}

.dsh-xqcify-hint {
  font-size: 12px;
  color: var(--dsw-alias-label-tertiary, #71717a);
}

.dsh-xqcify-divider {
  height: 0.5px;
  background: var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.18));
}

.dsh-xqcify-custom-fields {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 4px 0 4px 24px;
}

.dsh-xqcify-field-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.dsh-xqcify-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.dsh-xqcify-field-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary, inherit);
}

.dsh-xqcify-input {
  height: 34px;
  padding: 0 10px;
  border-radius: var(--dsw-radius-md, 8px);
  border: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, 0.28));
  background: var(--dsw-alias-bg-layer-3, transparent);
  color: var(--dsw-alias-label-primary, inherit);
  font-size: 13px;
  font-family: inherit;
}

.dsh-xqcify-input:focus {
  outline: none;
  border-color: var(--dsw-alias-state-business-primary, #3b82f6);
}

.dsh-xqcify-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.dsh-xqcify-action-primary,
.dsh-xqcify-action-ghost {
  height: 30px;
  padding: 0 12px;
  border-radius: var(--dsw-radius-md, 8px);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
}

.dsh-xqcify-action-primary {
  border: none;
  background: var(--dsw-alias-state-business-primary, #3b82f6);
  color: #ffffff;
}

.dsh-xqcify-action-primary:disabled {
  opacity: 0.45;
  cursor: default;
}

.dsh-xqcify-action-ghost {
  border: 0.5px solid var(--dsw-alias-border-l4, rgba(128, 128, 128, 0.28));
  background: transparent;
  color: var(--dsw-alias-label-secondary, inherit);
}

.dsh-xqcify-saved {
  font-size: 12px;
  color: var(--dsw-alias-state-success-primary, #22c55e);
}

.dsh-xqcify-error {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--dsw-alias-state-error-primary, #ef4444);
}
`.trim();
