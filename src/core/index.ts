export { detectPromptLanguage, stripTechnicalTokens, type PromptLanguage } from './language.ts';
export {
  XQCIFY_SYSTEM_PROMPT,
  XQC_PERSONA_ANGLES,
  buildRewritePrompt,
  isPersonaAngleId,
  normalizeAngleIds,
  pickPersonaAngle,
  sanitizeRewrittenOutput,
  type BuildRewritePromptOptions,
  type PersonaAngle,
  type PersonaAngleId,
  type RewritePromptPayload,
} from './prompts.ts';
export {
  MAX_PROMPT_CHARS,
  MAX_PREVIOUS_ATTEMPT_CHARS,
  MAX_TOTAL_INPUT_CHARS,
  validateRewriteInput,
  streamXqcify,
  type TextStreamProvider,
  type TextStreamRequest,
  type XqcifyRequest,
  type XqcifyResult,
} from './rewriter.ts';
export {
  PromptTransformAnimator,
  computeBackspacePlan,
  splitCodePoints,
  type BackspacePlan,
  type BackspaceStep,
  type TimerAdapter,
  type TransformAnimatorCallbacks,
} from './animator.ts';
