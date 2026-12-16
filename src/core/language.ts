export type PromptLanguage = 'zh' | 'en';

const FENCED_CODE_BLOCK_RE = /```[\s\S]*?```/g;
const INLINE_CODE_RE = /`[^`\n]+`/g;
const URL_RE = /https?:\/\/[^\s\p{Script=Han}\u3000-\u303f\uff00-\uffef“”‘’…—]+/giu;
const PATH_LIKE_RE = /(?<![\p{L}\p{M}\p{N}_.-])(?:[A-Za-z]:[\\/]|\/)?(?:[\p{L}\p{M}\p{N}_.-]+[\\/])+[\p{L}\p{M}\p{N}_.-]+/gu;
const CJK_CHAR_RE = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/g;
const LATIN_WORD_RE = /[A-Za-z]{2,}/g;

// A path can touch Chinese prose on either side, e.g. 修复src/用户/入口.ts的.
// Keep those words while discarding Unicode directory and file names.
function removePath(path: string): string {
  const prefix = path.match(/^(\p{Script=Han}+)(?=[A-Za-z_.])/u)?.[1] ?? '';
  const file = path.slice(Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1);
  const suffix = file.match(/\.[A-Za-z0-9]+(\p{Script=Han}.*)$/u)?.[1] ?? '';
  return prefix + ' ' + suffix;
}

/**
 * Strip code blocks, inline code, URLs, and file paths so technical snippets
 * do not distort natural-language detection on Chinese developer prompts.
 */
export function stripTechnicalTokens(input: string): string {
  return input
    .replace(FENCED_CODE_BLOCK_RE, ' ')
    .replace(INLINE_CODE_RE, ' ')
    .replace(URL_RE, ' ')
    .replace(PATH_LIKE_RE, removePath);
}

/**
 * Detect whether the user's prompt is predominantly Chinese or English.
 * Even when a Chinese developer mixes in TypeScript code or file paths,
 * any meaningful Chinese prose keeps the output in pure idiomatic Chinese.
 */
export function detectPromptLanguage(input: string): PromptLanguage {
  const prose = stripTechnicalTokens(input).trim();
  const sample = prose.length > 0 ? prose : input;

  const cjkCount = sample.match(CJK_CHAR_RE)?.length ?? 0;
  if (cjkCount === 0) {
    return 'en';
  }

  const latinWords = sample.match(LATIN_WORD_RE)?.length ?? 0;
  // A single Chinese character carries roughly a word's worth of meaning.
  // Favor Chinese whenever CJK characters represent at least ~20% of prose tokens.
  if (cjkCount >= 2 && cjkCount * 4 >= latinWords) {
    return 'zh';
  }
  return cjkCount >= latinWords ? 'zh' : 'en';
}
