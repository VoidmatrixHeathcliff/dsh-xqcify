import { streamXqcify } from '../core/index.ts';
import type { XqcifyModelConfigStore, XqcifyPluginConfig } from './config-store.ts';
import { createDshLlmProvider, resolveEffectiveRoute } from './llm-bridge.ts';
import type { DshCommandsLike, DshHostContext } from './types.ts';

const USAGE_TEXT = [
  '在 DSH Web 或支持斜杠命令的 TUI 会话中输入 /xqc <你的原始提示词>。',
  '例如 /xqc 帮我排查登录接口偶发 500 报错并补单测',
  '一次性返回纯文本，不自动提交给 Agent。请勿通过 dsh headless 执行。',
].join('\n');

/**
 * Web and TUI clients that dispatch ctx.commands receive one plain-text CommandResult.
 * Never submit the result to the agent or invoke dsh headless.
 */
export function registerXqcCommand(
  ctx: DshHostContext,
  commands: DshCommandsLike,
  store: XqcifyModelConfigStore,
  pluginConfig: XqcifyPluginConfig,
): () => void {
  return commands.register({
    name: 'xqc',
    description: '将提示词一键转换为原版 xQc 直播编程风格（只改写，不自动执行）',
    input: {
      hint: '<输入要转换的提示词 / Prompt to xQc-ify>',
      attachments: false,
    },
    handler: async (invocation) => {
      // rc.3 parseCommand retains everything after the name, including the separator.
      const prompt = invocation.rawInput.replace(/^(?:\r\n|[ \t\r\n])/, '');
      if (prompt.trim().length === 0) {
        return {
          kind: 'error',
          text: USAGE_TEXT,
        };
      }

      try {
        const route = await resolveEffectiveRoute(ctx, store);
        const provider = createDshLlmProvider({
          ctx,
          route,
          maxOutputTokens: pluginConfig.maxOutputTokens,
          timeoutMs: pluginConfig.timeoutMs,
        });

        const result = await streamXqcify(provider, {
          prompt,
          signal: invocation.signal,
        });

        return {
          kind: 'success',
          text: result.text,
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          kind: 'error',
          text: `xQcify 转换失败: ${message}`,
        };
      }
    },
  });
}
