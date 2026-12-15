/**
 * Single source of truth for the AI Model label in BidSphere frontend modules.
 * Actual model selection and API keys live strictly on the backend (`AI_MODEL`).
 */
export const DEFAULT_AI_MODEL = "claude-haiku-5-5";
export const DEFAULT_ANTHROPIC_MODEL = DEFAULT_AI_MODEL;
export const AI_MODEL = DEFAULT_AI_MODEL;
export const ANTHROPIC_MODEL = DEFAULT_AI_MODEL;

export function getAiModel(): string {
  return DEFAULT_AI_MODEL;
}

export const getAnthropicModel = getAiModel;
