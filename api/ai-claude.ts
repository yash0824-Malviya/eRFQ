import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  getAiModel,
  getAnthropicApiKey,
  getAnthropicWorkspaceId,
} from "./aiConfig.ts";
import {
  calculateWeightedEvaluationScore,
  validateAndScoreEvaluation,
  type EvaluationContext,
} from "../src/utils/aiEvaluationScore.ts";
import type { AIEvaluationErrorCategory } from "../src/types/aiEvaluationErrors.ts";

const ANTHROPIC_ENDPOINT = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2023-06-01";

export interface ClaudeRequestBody {
  prompt?: string;
  system?: string;
  rfq_context?: string;
  cache_control?: boolean;
  messages?: Array<{ role: string; content: string }>;
  max_tokens?: number;
  rfq_id?: string;
  request_type?: "recommendation" | "chat" | string;
  evaluation_context?: EvaluationContext;
  evaluation_debug?: {
    enabled?: boolean;
    evaluation_run_id?: string;
  };
}

export class ClaudeGatewayError extends Error {
  readonly statusCode: number;
  readonly category: AIEvaluationErrorCategory;
  readonly retryable: boolean;
  readonly technicalDetails?: string;

  constructor(details: {
    message: string;
    category: AIEvaluationErrorCategory;
    statusCode?: number;
    retryable?: boolean;
    technicalDetails?: string;
  }) {
    super(details.message);
    this.name = "ClaudeGatewayError";
    this.category = details.category;
    this.statusCode = details.statusCode ?? 500;
    this.retryable = details.retryable ?? false;
    this.technicalDetails = details.technicalDetails;
  }
}

export class EvaluationValidationError extends ClaudeGatewayError {
  constructor(message: string, category: AIEvaluationErrorCategory = "AI_RESPONSE_SCHEMA_ERROR") {
    super({
      message,
      category,
      statusCode: 422,
      retryable: false,
    });
    this.name = "EvaluationValidationError";
  }
}

/** Validate the caller's current quotation set before spending a provider call. */
function validateEvaluationContext(body: ClaudeRequestBody): EvaluationContext | undefined {
  const context = body.evaluation_context;
  if (context === undefined) return undefined;
  const invalid = (message: string, category: AIEvaluationErrorCategory = "QUOTATION_DATA_INCOMPLETE"): never => {
    throw new EvaluationValidationError(`AI evaluation incomplete: ${message}`, category);
  };
  if (!context || typeof context !== "object" || Array.isArray(context)) {
    return invalid("evaluation context is invalid.");
  }
  const nonempty = (value: unknown): value is string =>
    typeof value === "string" && value.trim().length > 0;
  if (!nonempty(context.rfq_id) || context.rfq_id !== body.rfq_id ||
    !nonempty(context.evaluation_run_id)) {
    return invalid("RFQ or evaluation run identity is missing or mismatched.", "QUOTATION_ROUND_MISMATCH");
  }
  if (body.evaluation_debug?.enabled === true &&
    body.evaluation_debug.evaluation_run_id !== context.evaluation_run_id) {
    return invalid("diagnostic run identity does not match the current evaluation.", "QUOTATION_DATA_INCOMPLETE");
  }
  if (!Array.isArray(context.quotations) || context.quotations.length === 0) {
    return invalid("current quotation identities are required.", "QUOTATION_DATA_INCOMPLETE");
  }
  const quotationIds = new Set<string>();
  const supplierIds = new Set<string>();
  for (const quote of context.quotations) {
    if (!quote || typeof quote !== "object" ||
      !nonempty(quote.quotation_id) || !nonempty(quote.supplier_id) ||
      !nonempty(quote.supplier_name) || quotationIds.has(quote.quotation_id) ||
      supplierIds.has(quote.supplier_id) ||
      (quote.total_value !== null && (typeof quote.total_value !== "number" ||
        !Number.isFinite(quote.total_value) || quote.total_value < 0))) {
      return invalid("each current quotation requires unique quotation/supplier IDs and valid pricing availability.", "QUOTATION_DATA_INCOMPLETE");
    }
    quotationIds.add(quote.quotation_id);
    supplierIds.add(quote.supplier_id);
  }
  try {
    calculateWeightedEvaluationScore({
      price_score: 0,
      delivery_score: 0,
      quality_score: 0,
      reliability_score: 0,
    }, context.weights);
  } catch {
    return invalid("all four configured weights must be non-negative integers totaling 100.", "QUOTATION_DATA_INCOMPLETE");
  }
  return context;
}

function scoreEvaluationResponse(
  rawText: string,
  stopReason: string | null,
  context: EvaluationContext,
): string {
  if (stopReason === "max_tokens") {
    throw new EvaluationValidationError("AI evaluation incomplete: Claude response was truncated.", "AI_RESPONSE_SCHEMA_ERROR");
  }
  try {
    const cleaned = rawText.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    // Capture the actual provider summary before normalization. An older saved
    // evaluation may contain backend-generated text and cannot supply this provenance.
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      parsed.provider_summary = typeof parsed.summary === "string" ? parsed.summary : undefined;
    }
    // Only the provider's actual score is the raw score. Do not trust a model
    // field that claims a different pre-calculation score.
    if (parsed && Array.isArray(parsed.ranking)) {
      parsed.ranking = parsed.ranking.map((row: unknown) =>
        row && typeof row === "object" && !Array.isArray(row)
          ? { ...row, raw_ai_score: (row as Record<string, unknown>).score }
          : row,
      );
    }
    return JSON.stringify(validateAndScoreEvaluation(parsed, context));
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new EvaluationValidationError(
        "AI evaluation incomplete: Claude did not return valid evaluation JSON.",
        "AI_RESPONSE_INVALID",
      );
    }
    throw new EvaluationValidationError(
      error instanceof Error ? error.message : "AI evaluation incomplete.",
      "AI_RESPONSE_SCHEMA_ERROR",
    );
  }
}

export interface ClaudeUsage {
  input_tokens?: number;
  output_tokens?: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
}

export interface ClaudeResult {
  text: string;
  tokensUsed: number;
  inputTokens?: number;
  outputTokens?: number;
  cacheReadInputTokens?: number;
  cacheCreationInputTokens?: number;
  /** Provider-reported model; requested model for older responses without it. */
  model: string;
  requestedModel: string;
  stopReason: string | null;
  usage: ClaudeUsage;
  evaluation_debug?: {
    rfq_id: string | null;
    evaluation_run_id: string;
    request: Record<string, unknown>;
    response: {
      model: string | null;
      stop_reason: string | null;
      usage: ClaudeUsage;
      text: string;
    };
  };
}

const DEFAULT_DAILY_TOKEN_BUDGET = 500_000;
const DEFAULT_RATE_LIMIT_WINDOW_MS = 60_000;
const DEFAULT_RATE_LIMIT_MAX = 20;

let dailyUsageState = {
  date: new Date().toISOString().slice(0, 10),
  tokens: 0,
};
const userRateBuckets = new Map<string, number[]>();

export function resetAiGatewayLimitsForTest(): void {
  dailyUsageState = { date: new Date().toISOString().slice(0, 10), tokens: 0 };
  userRateBuckets.clear();
}

function getDailyTokenBudget(): number {
  const raw = Number(process.env.AI_DAILY_TOKEN_BUDGET);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : DEFAULT_DAILY_TOKEN_BUDGET;
}

function getRateLimitMax(): number {
  const raw = Number(process.env.AI_RATE_LIMIT_MAX);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : DEFAULT_RATE_LIMIT_MAX;
}

function checkAndRecordUserRateLimit(userKey: string, nowMs = Date.now()): void {
  const max = getRateLimitMax();
  const windowStart = nowMs - DEFAULT_RATE_LIMIT_WINDOW_MS;
  const timestamps = (userRateBuckets.get(userKey) ?? []).filter((t) => t > windowStart);
  if (timestamps.length >= max) {
    throw new ClaudeGatewayError({
      message: `Rate limit exceeded: maximum ${max} AI requests per minute per user.`,
      category: "AI_PROVIDER_RATE_LIMIT",
      statusCode: 429,
      retryable: true,
    });
  }
  timestamps.push(nowMs);
  userRateBuckets.set(userKey, timestamps);
}

function checkDailyTokenBudget(): void {
  const today = new Date().toISOString().slice(0, 10);
  if (dailyUsageState.date !== today) {
    dailyUsageState = { date: today, tokens: 0 };
  }
  const budget = getDailyTokenBudget();
  if (dailyUsageState.tokens >= budget) {
    throw new ClaudeGatewayError({
      message: `Daily AI token budget (${budget.toLocaleString()} tokens) exceeded.`,
      category: "AI_PROVIDER_RATE_LIMIT",
      statusCode: 429,
      retryable: false,
    });
  }
}

function recordDailyTokenUsage(tokens: number): void {
  const today = new Date().toISOString().slice(0, 10);
  if (dailyUsageState.date !== today) {
    dailyUsageState = { date: today, tokens: 0 };
  }
  dailyUsageState.tokens += Math.max(0, tokens);
}

export async function handleClaudeRequest(
  body: ClaudeRequestBody,
  options?: { userKey?: string },
): Promise<ClaudeResult> {
  if (options?.userKey) {
    checkAndRecordUserRateLimit(options.userKey);
  }
  checkDailyTokenBudget();

  const apiKey = getAnthropicApiKey();
  if (!apiKey) {
    throw new ClaudeGatewayError({
      message: "Anthropic API key is not configured on the BidSphere server (ANTHROPIC_API_KEY missing).",
      category: "AI_PROVIDER_AUTH_ERROR",
      statusCode: 401,
      retryable: false,
    });
  }

  const workspaceId = getAnthropicWorkspaceId();
  if (workspaceId && !/^wrkspc_[a-zA-Z0-9]+$/.test(workspaceId)) {
    throw new ClaudeGatewayError({
      message: "Invalid ANTHROPIC_WORKSPACE_ID format. Workspace ID must start with 'wrkspc_'.",
      category: "AI_PROVIDER_AUTH_ERROR",
      statusCode: 400,
      retryable: false,
    });
  }

  const messages =
    Array.isArray(body.messages) && body.messages.length > 0
      ? body.messages
      : body.prompt && typeof body.prompt === "string"
        ? [{ role: "user", content: body.prompt }]
        : null;

  if (!messages) {
    throw new ClaudeGatewayError({
      message: "Missing or invalid 'prompt' or 'messages' field in request body.",
      category: "QUOTATION_DATA_INCOMPLETE",
      statusCode: 400,
      retryable: false,
    });
  }
  const evaluationContext = validateEvaluationContext(body);

  const model = getAiModel();
  const defaultMax = body.request_type === "recommendation" && body.cache_control ? 800 : 4096;
  const maxTokens = Math.min(Math.max(Number(body.max_tokens) || defaultMax, 256), 8192);
  const startTime = Date.now();

  const useCacheControl = body.cache_control === true;
  const formattedMessages =
    useCacheControl && body.rfq_context && typeof body.prompt === "string"
      ? [
          {
            role: "user",
            content: [
              { type: "text", text: body.rfq_context, cache_control: { type: "ephemeral" } },
              { type: "text", text: body.prompt },
            ],
          },
        ]
      : messages;
  const payload: Record<string, unknown> = {
    model,
    max_tokens: maxTokens,
    temperature: 0,
    messages: formattedMessages,
  };
  if (body.system && typeof body.system === "string") {
    payload.system = useCacheControl
      ? [{ type: "text", text: body.system, cache_control: { type: "ephemeral" } }]
      : body.system;
  }

  let response: Response;
  try {
    response = await fetch(ANTHROPIC_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": ANTHROPIC_VERSION,
        ...(workspaceId ? { "anthropic-workspace-id": workspaceId } : {}),
      },
      body: JSON.stringify(payload),
    });
  } catch (networkErr) {
    const latency = Date.now() - startTime;
    if (process.env.NODE_ENV === "development") {
      // eslint-disable-next-line no-console
      console.error("[AI Server] Network error contacting Anthropic:", {
        model,
        request_type: body.request_type || "general",
        rfq_id: body.rfq_id || "N/A",
        latency_ms: latency,
        error: networkErr instanceof Error ? networkErr.message : String(networkErr),
      });
    }
    throw new ClaudeGatewayError({
      message: "Failed to reach Anthropic API server. Connection timed out or server is unreachable.",
      category: "AI_PROVIDER_TIMEOUT",
      statusCode: 504,
      retryable: true,
      technicalDetails: networkErr instanceof Error ? networkErr.message : String(networkErr),
    });
  }

  const latency = Date.now() - startTime;
  const json = (await response.json()) as {
    model?: string;
    stop_reason?: string | null;
    content?: Array<{ type: string; text?: string }>;
    usage?: ClaudeUsage;
    error?: { message?: string; type?: string };
  };

  if (!response.ok) {
    const errMsg = json.error?.message || response.statusText || "Anthropic error";
    if (process.env.NODE_ENV === "development") {
      // eslint-disable-next-line no-console
      console.error("[AI Server] Anthropic API returned failure:", {
        status: response.status,
        model,
        request_type: body.request_type || "general",
        rfq_id: body.rfq_id || "N/A",
        latency_ms: latency,
        error: errMsg,
      });
    }

    const status = response.status;
    if (status === 401 || status === 403) {
      throw new ClaudeGatewayError({
        message: `Anthropic authentication failed: invalid or unauthorized API key (HTTP ${status}). Verify ANTHROPIC_API_KEY.`,
        category: "AI_PROVIDER_AUTH_ERROR",
        statusCode: 401,
        retryable: false,
        technicalDetails: errMsg,
      });
    }

    if (status === 404 || (status === 400 && /model|not_found_error/i.test(`${json.error?.type || ""} ${errMsg}`))) {
      throw new ClaudeGatewayError({
        message: `Invalid or unavailable Anthropic model "${model}": ${errMsg}. Verify AI_MODEL in server environment.`,
        category: "AI_PROVIDER_UNAVAILABLE",
        statusCode: 400,
        retryable: false,
        technicalDetails: errMsg,
      });
    }

    if (status === 429) {
      throw new ClaudeGatewayError({
        message: `Anthropic API rate limit exceeded (HTTP 429): ${errMsg}`,
        category: "AI_PROVIDER_RATE_LIMIT",
        statusCode: 429,
        retryable: true,
        technicalDetails: errMsg,
      });
    }

    throw new ClaudeGatewayError({
      message: `Claude API error (${status}): ${errMsg}`,
      category: "AI_PROVIDER_UNAVAILABLE",
      statusCode: status >= 500 && status <= 504 ? status : 503,
      retryable: true,
      technicalDetails: errMsg,
    });
  }
  const textBlock = json.content?.find((c) => c.type === "text" && c.text);
  if (!textBlock?.text) {
    if (process.env.NODE_ENV === "development") {
      // eslint-disable-next-line no-console
      console.error("[AI Server] Claude returned empty content:", {
        model,
        request_type: body.request_type || "general",
        rfq_id: body.rfq_id || "N/A",
        latency_ms: latency,
      });
    }
    throw new ClaudeGatewayError({
      message: "Claude returned no text content.",
      category: "AI_RESPONSE_INVALID",
      statusCode: 422,
      retryable: false,
    });
  }

  const inputTokens = json.usage?.input_tokens ?? 0;
  const outputTokens = json.usage?.output_tokens ?? 0;
  const cacheReadInputTokens = json.usage?.cache_read_input_tokens ?? 0;
  const cacheCreationInputTokens = json.usage?.cache_creation_input_tokens ?? 0;
  const tokensUsed = inputTokens + outputTokens;
  recordDailyTokenUsage(tokensUsed);
  const responseModel = typeof json.model === "string" && json.model.trim()
    ? json.model
    : null;
  const stopReason = typeof json.stop_reason === "string" ? json.stop_reason : null;
  const usage = json.usage ?? {};

  // Always log structured token usage per call (never logs prompts or API keys)
  // eslint-disable-next-line no-console
  console.info("[AI Server Usage]", {
    time: new Date().toISOString(),
    feature: body.request_type || "general",
    model: responseModel ?? model,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    cache_read_input_tokens: cacheReadInputTokens,
    cache_creation_input_tokens: cacheCreationInputTokens,
  });

  const result: ClaudeResult = {
    text: evaluationContext
      ? scoreEvaluationResponse(textBlock.text, stopReason, evaluationContext)
      : textBlock.text,
    tokensUsed,
    inputTokens,
    outputTokens,
    cacheReadInputTokens,
    cacheCreationInputTokens,
    model: responseModel ?? model,
    requestedModel: model,
    stopReason,
    usage,
  };

  // Explicitly opt in for a single development evaluation. Keep quotation
  // contents out of production diagnostics and never capture request headers.
  const runId = body.evaluation_debug?.evaluation_run_id;
  if (
    process.env.NODE_ENV === "development" &&
    body.evaluation_debug?.enabled === true &&
    typeof runId === "string" &&
    runId.trim()
  ) {
    result.evaluation_debug = {
      rfq_id: typeof body.rfq_id === "string" ? body.rfq_id : null,
      evaluation_run_id: runId.trim(),
      request: payload,
      response: {
        model: responseModel,
        stop_reason: stopReason,
        usage,
        text: textBlock.text,
      },
    };
  }

  return result;
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
): Promise<void> {
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({
      success: false,
      category: "QUOTATION_DATA_INCOMPLETE",
      message: "Method Not Allowed. Use POST /api/ai/claude.",
    });
    return;
  }

  try {
    let body = req.body as ClaudeRequestBody;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch {
        res.status(400).json({
          success: false,
          category: "QUOTATION_DATA_INCOMPLETE",
          message: "Invalid JSON body.",
        });
        return;
      }
    }

    const rawToken =
      (req.headers?.["x-bidsphere-access-token"] as string | undefined) ||
      (req.headers?.authorization as string | undefined) ||
      (req.headers?.["x-forwarded-for"] as string | undefined) ||
      req.socket?.remoteAddress ||
      "anonymous";
    const userKey = String(rawToken).slice(0, 64);

    const result = await handleClaudeRequest(body || {}, { userKey });
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "AI request failed.";
    const category = err instanceof ClaudeGatewayError
      ? err.category
      : "AI_PROVIDER_UNAVAILABLE";
    const statusCode = err instanceof ClaudeGatewayError
      ? err.statusCode
      : 500;
    const retryable = err instanceof ClaudeGatewayError
      ? err.retryable
      : false;
    const technicalDetails = err instanceof ClaudeGatewayError
      ? err.technicalDetails
      : undefined;

    res.status(statusCode).json({
      success: false,
      category,
      message,
      statusCode,
      retryable,
      technicalDetails,
    });
  }
}
