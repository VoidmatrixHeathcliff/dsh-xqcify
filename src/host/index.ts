import { homedir } from 'node:os';
import { join } from 'node:path';
import z from '@deepseek-ai/schemastery';
import { registerXqcCommand } from './command.ts';
import { XqcifyModelConfigStore, type XqcifyPluginConfig } from './config-store.ts';
import { registerXqcifyRoutes } from './routes.ts';
import type { DshHostContext } from './types.ts';

export const name = 'dsh-xqcify';
export const inject = ['llm'];

export const Config = z.object({
  provider: z
    .string()
    .description('可选高级配置：自定义转换模型 Provider ID（留空则自动跟随 DSH 当前默认模型）'),
  model: z
    .string()
    .description('可选高级配置：自定义转换模型 ID（需与 Provider 成对配置，留空则跟随默认模型）'),
  maxOutputTokens: z
    .number()
    .step(1)
    .min(128)
    .max(8192)
    .default(2048)
    .description('改写提示词的最大输出 Token 上限'),
  timeoutMs: z
    .number()
    .step(1)
    .min(3000)
    .max(120000)
    .default(45000)
    .description('单次风格转换超时时间（毫秒）'),
});

export interface ApplyOptions {
  /** Override settings file path (pass null in tests for pure in-memory storage). */
  readonly persistPath?: string | null;
}

export function defaultPersistPath(ctx: DshHostContext, env = process.env): string {
  const customPath = env.DSH_XQCIFY_CONFIG_PATH?.trim();
  if (customPath) return customPath;
  const profile = ctx.get?.('profileContext') as { dir?: string } | undefined;
  const dir = profile?.dir?.trim() || env.DSH_HOME?.trim() || join(homedir(), '.dsh');
  return join(dir, 'dsh-xqcify.json');
}

export function apply(
  ctx: DshHostContext,
  rawConfig?: Partial<XqcifyPluginConfig>,
  options?: ApplyOptions,
): void {
  const pluginConfig: XqcifyPluginConfig = {
    provider: rawConfig?.provider,
    model: rawConfig?.model,
    maxOutputTokens: rawConfig?.maxOutputTokens ?? 2048,
    timeoutMs: rawConfig?.timeoutMs ?? 45_000,
  };

  const persistPath =
    options?.persistPath !== undefined ? options.persistPath : defaultPersistPath(ctx);
  const store = new XqcifyModelConfigStore(pluginConfig, persistPath);

  ctx.inject(['connection'], (connCtx: DshHostContext) => {
    const { connection } = connCtx;
    if (!connection) return;
    connCtx.effect(() => registerXqcifyRoutes(connCtx, connection, store, pluginConfig));
  });

  ctx.inject(['commands'], (cmdCtx: DshHostContext) => {
    const { commands } = cmdCtx;
    if (!commands) return;
    cmdCtx.effect(() => registerXqcCommand(cmdCtx, commands, store, pluginConfig));
  });
}

export { XqcifyModelConfigStore } from './config-store.ts';
export { registerXqcCommand } from './command.ts';
export { registerXqcifyRoutes } from './routes.ts';
export { createDshLlmProvider, listAvailableModels, resolveEffectiveRoute } from './llm-bridge.ts';
export * from '../shared/protocol.ts';
