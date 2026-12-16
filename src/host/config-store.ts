import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { XqcifyModelRoute } from '../shared/protocol.ts';

export interface XqcifyPluginConfig {
  readonly provider?: string;
  readonly model?: string;
  readonly maxOutputTokens: number;
  readonly timeoutMs: number;
}

type PersistedSettingsFile =
  | { mode: 'default' }
  | ({ mode: 'custom' } & XqcifyModelRoute);

function normalizeRoute(provider?: string | null, model?: string | null): XqcifyModelRoute | null {
  const p = typeof provider === 'string' ? provider.trim() : '';
  const m = typeof model === 'string' ? model.trim() : '';
  if (!p || !m) return null;
  return { provider: p, model: m };
}

/**
 * Holds the user's optional advanced model override (provider + model).
 * - Starts with cordis config values if configured.
 * - Optionally reads/writes a tiny JSON file only when `persistPath` is provided
 *   and the user explicitly saves custom settings.
 */
export class XqcifyModelConfigStore {
  private readonly persistPath: string | null;
  private override: XqcifyModelRoute | null;

  constructor(initialConfig: { provider?: string; model?: string }, persistPath: string | null) {
    this.persistPath = persistPath;
    const fromCordis = normalizeRoute(initialConfig.provider, initialConfig.model);
    const fromDisk = this.readFromDisk();
    // undefined = never saved, null = explicitly follow the DSH default.
    this.override = fromDisk === undefined ? fromCordis : fromDisk;
  }

  getOverride(): XqcifyModelRoute | null {
    return this.override;
  }

  setOverride(provider?: string | null, model?: string | null): XqcifyModelRoute | null {
    const next = normalizeRoute(provider, model);
    if (!next && (provider != null || model != null)) {
      throw new Error('Custom model override requires both provider and model.');
    }
    this.writeToDisk(next ? { mode: 'custom', ...next } : { mode: 'default' });
    this.override = next;
    return this.override;
  }

  private readFromDisk(): XqcifyModelRoute | null | undefined {
    if (!this.persistPath) return undefined;
    try {
      const raw = readFileSync(this.persistPath, 'utf8');
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return undefined;
      // Migrate legacy {} and { provider, model } on the next explicit save.
      if (parsed.mode === 'default' || Object.keys(parsed).length === 0) return null;
      if (parsed.mode !== undefined && parsed.mode !== 'custom') return undefined;
      return normalizeRoute(parsed.provider, parsed.model) ?? undefined;
    } catch {
      return undefined;
    }
  }

  private writeToDisk(payload: PersistedSettingsFile): void {
    if (!this.persistPath) return;
    mkdirSync(dirname(this.persistPath), { recursive: true });
    const temporary = `${this.persistPath}.${randomUUID()}.tmp`;
    writeFileSync(temporary, `${JSON.stringify(payload, null, 2)}\n`, { flag: 'wx', flush: true });
    renameSync(temporary, this.persistPath);
  }
}
