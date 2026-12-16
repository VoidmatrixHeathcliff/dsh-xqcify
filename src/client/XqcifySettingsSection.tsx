import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { XqcifyModelsResponse } from '../shared/protocol.ts';
import { fetchXqcifyModels, saveXqcifyModelConfig } from './api.ts';
import { resolveClientCopy } from './i18n.ts';

export interface XqcifySettingsSectionProps {
  readonly getLocale?: () => string | undefined;
}

export function XqcifySettingsSection({
  getLocale,
}: XqcifySettingsSectionProps): React.JSX.Element {
  const copy = resolveClientCopy(getLocale?.());

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<XqcifyModelsResponse | null>(null);

  const [mode, setMode] = useState<'default' | 'custom'>('default');
  const [provider, setProvider] = useState('');
  const [model, setModel] = useState('');
  const requestIdRef = useRef(0);
  const saveRef = useRef<AbortController | null>(null);

  function beginEdit() {
    if (saveRef.current) return false;
    ++requestIdRef.current;
    setError(null);
    setSavedFlag(false);
    return true;
  }

  const syncFromResponse = useCallback((res: XqcifyModelsResponse) => {
    setData(res);
    if (res.customRoute) {
      setMode('custom');
      setProvider(res.customRoute.provider);
      setModel(res.customRoute.model);
    } else {
      setMode('default');
      setProvider(res.defaultRoute?.provider ?? '');
      setModel(res.defaultRoute?.model ?? '');
    }
  }, []);

  useEffect(() => {
    const id = ++requestIdRef.current;
    const ac = new AbortController();
    setLoading(true);
    setError(null);
    fetchXqcifyModels(ac.signal)
      .then((res) => {
        if (id === requestIdRef.current) {
          syncFromResponse(res);
        }
      })
      .catch((err) => {
        if (id === requestIdRef.current) {
          setError(err instanceof Error ? err.message : String(err));
        }
      })
      .finally(() => {
        if (id === requestIdRef.current) {
          setLoading(false);
        }
      });
    return () => {
      ++requestIdRef.current;
      ac.abort();
      saveRef.current?.abort();
      saveRef.current = null;
    };
  }, [syncFromResponse]);

  const handleSave = useCallback(
    async (nextMode: 'default' | 'custom', nextProvider: string, nextModel: string) => {
      if (saveRef.current) return;
      const id = ++requestIdRef.current;
      const ac = new AbortController();
      saveRef.current = ac;
      setSaving(true);
      setSavedFlag(false);
      setError(null);
      try {
        const res = await saveXqcifyModelConfig(
          nextMode === 'default'
            ? { provider: null, model: null }
            : { provider: nextProvider.trim(), model: nextModel.trim() },
          ac.signal,
        );
        if (id !== requestIdRef.current) return;
        syncFromResponse(res);
        setSavedFlag(true);
      } catch (err) {
        if (id === requestIdRef.current) setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (id === requestIdRef.current) {
          saveRef.current = null;
          setSaving(false);
        }
      }
    },
    [syncFromResponse],
  );

  const defaultSummary = data?.defaultRoute
    ? `${data.defaultRoute.provider} / ${data.defaultRoute.model}`
    : copy.noDefaultModel;

  const selectedKey = provider && model ? `${provider}::${model}` : '';

  return (
    <div className="dsh-xqcify-settings">
      <div className="dsh-xqcify-settings-header">
        <h3 className="dsh-xqcify-settings-title">{copy.settingsTitle}</h3>
        <p className="dsh-xqcify-settings-sub">{copy.settingsSubtitle}</p>
      </div>

      {loading ? (
        <p className="dsh-xqcify-settings-hint">{copy.loadingModels}</p>
      ) : (
        <div className="dsh-xqcify-card">
          <label className="dsh-xqcify-radio-row">
            <input
              type="radio"
              name="dsh-xqcify-mode"
              checked={mode === 'default'}
              disabled={saving}
              onChange={() => {
                void handleSave('default', '', '');
              }}
            />
            <div className="dsh-xqcify-radio-body">
              <div className="dsh-xqcify-label">{copy.modeDefaultLabel}</div>
              <div className="dsh-xqcify-hint">
                {copy.modeDefaultDesc}
                <code>{defaultSummary}</code>
              </div>
            </div>
          </label>

          <div className="dsh-xqcify-divider" />

          <label className="dsh-xqcify-radio-row">
            <input
              type="radio"
              name="dsh-xqcify-mode"
              checked={mode === 'custom'}
              disabled={saving}
              onChange={() => {
                if (beginEdit()) setMode('custom');
              }}
            />
            <div className="dsh-xqcify-radio-body">
              <div className="dsh-xqcify-label">{copy.modeCustomLabel}</div>
              <div className="dsh-xqcify-hint">{copy.modeCustomDesc}</div>
            </div>
          </label>

          {mode === 'custom' && (
            <div className="dsh-xqcify-custom-fields">
              {data && data.models.length > 0 && (
                <div className="dsh-xqcify-field">
                  <label className="dsh-xqcify-field-label">{copy.modelPresetLabel}</label>
                  <select
                    className="dsh-xqcify-input"
                    value={selectedKey}
                    disabled={saving}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (!raw) return;
                      const sep = raw.indexOf('::');
                      if (sep > 0 && beginEdit()) {
                        setProvider(raw.slice(0, sep));
                        setModel(raw.slice(sep + 2));
                      }
                    }}
                  >
                    <option value="">{copy.modelPresetPlaceholder}</option>
                    {data.models.map((item) => {
                      const key = `${item.provider}::${item.model}`;
                      return (
                        <option key={key} value={key}>
                          {item.providerName} · {item.modelName} ({item.model})
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              <div className="dsh-xqcify-field-row">
                <div className="dsh-xqcify-field">
                  <label className="dsh-xqcify-field-label">{copy.providerLabel}</label>
                  <input
                    type="text"
                    className="dsh-xqcify-input"
                    value={provider}
                    disabled={saving}
                    placeholder="e.g. deepseek-account"
                    onChange={(e) => {
                      if (beginEdit()) setProvider(e.target.value);
                    }}
                  />
                </div>
                <div className="dsh-xqcify-field">
                  <label className="dsh-xqcify-field-label">{copy.modelLabel}</label>
                  <input
                    type="text"
                    className="dsh-xqcify-input"
                    value={model}
                    disabled={saving}
                    placeholder="e.g. deepseek-flash"
                    onChange={(e) => {
                      if (beginEdit()) setModel(e.target.value);
                    }}
                  />
                </div>
              </div>

              <div className="dsh-xqcify-actions">
                <button
                  type="button"
                  className="dsh-xqcify-action-primary"
                  disabled={saving || !provider.trim() || !model.trim()}
                  onClick={() => void handleSave('custom', provider, model)}
                >
                  {saving ? copy.savingButton : copy.saveButton}
                </button>
                <button
                  type="button"
                  className="dsh-xqcify-action-ghost"
                  disabled={saving}
                  onClick={() => void handleSave('default', '', '')}
                >
                  {copy.resetButton}
                </button>
                {savedFlag && <span className="dsh-xqcify-saved">{copy.savedNotice}</span>}
              </div>
            </div>
          )}

          {error && <p className="dsh-xqcify-error">{error}</p>}
        </div>
      )}

      <p className="dsh-xqcify-cli-hint">{copy.cliHint}</p>
    </div>
  );
}
