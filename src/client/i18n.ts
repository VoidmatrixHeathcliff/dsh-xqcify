export interface ClientCopy {
  readonly transformIdle: string;
  readonly transformEmpty: string;
  readonly transformStructured: string;
  readonly transformBusy: string;
  readonly reroll: string;
  readonly restore: string;
  readonly errorPrefix: string;
  readonly settingsNav: string;
  readonly settingsTitle: string;
  readonly settingsSubtitle: string;
  readonly modeDefaultLabel: string;
  readonly modeDefaultDesc: string;
  readonly modeCustomLabel: string;
  readonly modeCustomDesc: string;
  readonly modelPresetLabel: string;
  readonly modelPresetPlaceholder: string;
  readonly providerLabel: string;
  readonly modelLabel: string;
  readonly saveButton: string;
  readonly savingButton: string;
  readonly savedNotice: string;
  readonly resetButton: string;
  readonly loadingModels: string;
  readonly noDefaultModel: string;
  readonly cliHint: string;
}

const ZH_COPY: ClientCopy = {
  transformIdle: '一键转换为 xQc 风格',
  transformEmpty: '先输入提示词，再一键转换为 xQc 风格',
  transformStructured: '草稿含文件引用或引用块，暂不支持一键改写，以免丢失引用。',
  transformBusy: '正在发癫转换中…点击取消并还原原稿',
  reroll: '不满意？换个戏路再 Roll 一版',
  restore: '撤销变身，还原原始提示词',
  errorPrefix: 'xQcify 转换失败：',
  settingsNav: 'xQcify',
  settingsTitle: 'xQcify 提示词风格转换器',
  settingsSubtitle:
    '默认直接复用 DSH 当前配置的模型；如需更快更省或换用指定模型，可在下方高级选项中单独覆盖。',
  modeDefaultLabel: '跟随 DSH 当前默认模型（推荐）',
  modeDefaultDesc: '当前生效默认模型：',
  modeCustomLabel: '高级选项：自定义转换模型',
  modeCustomDesc: '仅影响 xQcify 风格转换与 /xqc 指令，不改变对话主模型。',
  modelPresetLabel: '快速选择已配置模型',
  modelPresetPlaceholder: '从已发现的模型中选择，或在下方手动填写…',
  providerLabel: 'Provider ID',
  modelLabel: 'Model ID',
  saveButton: '保存模型配置',
  savingButton: '保存中…',
  savedNotice: '已生效',
  resetButton: '恢复跟随默认',
  loadingModels: '正在读取可用模型列表…',
  noDefaultModel: '未检测到默认模型',
  cliHint: '在 Web 或支持斜杠命令的 TUI 会话中输入 /xqc <提示词>，一次性返回纯文本。请勿通过 dsh headless 执行。',
};

const EN_COPY: ClientCopy = {
  transformIdle: 'xQc-ify prompt',
  transformEmpty: 'Type a prompt first to xQc-ify it',
  transformStructured: 'Rewriting is disabled to preserve file references and quote blocks in this draft.',
  transformBusy: 'Transforming… click to cancel and restore',
  reroll: 'Reroll with a fresh xQc angle',
  restore: 'Undo and restore original prompt',
  errorPrefix: 'xQcify failed: ',
  settingsNav: 'xQcify',
  settingsTitle: 'xQcify Prompt Style Transformer',
  settingsSubtitle:
    'Uses your current DSH default model automatically. Optionally override it below for faster or cheaper rewrites.',
  modeDefaultLabel: 'Follow current DSH default model (Recommended)',
  modeDefaultDesc: 'Current default model: ',
  modeCustomLabel: 'Advanced: Custom rewrite model',
  modeCustomDesc: 'Applies only to xQcify button & /xqc command without changing your chat model.',
  modelPresetLabel: 'Pick from configured models',
  modelPresetPlaceholder: 'Select a discovered model, or enter provider/model below…',
  providerLabel: 'Provider ID',
  modelLabel: 'Model ID',
  saveButton: 'Save model',
  savingButton: 'Saving…',
  savedNotice: 'Saved',
  resetButton: 'Reset to default',
  loadingModels: 'Loading available models…',
  noDefaultModel: 'No default model detected',
  cliHint: 'Use /xqc <prompt> in Web or a TUI with slash commands for one plain-text result. Do not use dsh headless.',
};

export function resolveClientCopy(localeHint?: string): ClientCopy {
  const lang = (
    localeHint ||
    (typeof document !== 'undefined' ? document.documentElement.lang : '') ||
    (typeof navigator !== 'undefined' ? navigator.language : '') ||
    'zh'
  ).toLowerCase();
  return lang.startsWith('zh') ? ZH_COPY : EN_COPY;
}
