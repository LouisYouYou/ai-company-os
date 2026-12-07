export type AiEngine = "AUTO" | "CLAUDE" | "CODEX" | "OLLAMA";

export interface TokenMetrics {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  tokensPerSecond: number;
  totalDurationMs: number;
  loadDurationMs: number;
}

export interface OllamaChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
  images?: string[];  // base64-encoded images for vision models
}

export interface OllamaChatRequest {
  model: string;
  messages: OllamaChatMessage[];
  stream?: boolean;
  // think: false disables Qwen3 extended thinking (top-level Ollama param, not in options)
  // Speeds up simple tasks significantly (125s → ~10s for summaries)
  think?: boolean;
  format?: Record<string, unknown>;
  options?: {
    num_ctx?: number;
    temperature?: number;
    top_p?: number;
    keep_alive?: string;
  };
}

export interface OllamaChatResponse {
  model: string;
  created_at: string;
  message: { role: string; content: string; thinking?: string };
  done: boolean;
  done_reason?: string;
  total_duration: number;
  load_duration: number;
  prompt_eval_count: number;
  prompt_eval_duration: number;
  eval_count: number;
  eval_duration: number;
}

export interface RouterDecision {
  engine: Exclude<AiEngine, "AUTO">;
  modelId?: string;
  reason: string;
  isLocal: boolean;
}

export interface OllamaModelInfo {
  name: string;
  size: number;
  format: string;
  quantization: string;
  contextLength: number;
  capabilities: string[];
  isCompatible: boolean;
  experimental?: boolean;
}

export interface OllamaHealthStatus {
  online: boolean;
  baseUrl: string;
  loadedModels: { name: string; size_vram: number; expires_at: string }[];
  checkedAt: string;
}

export interface OllamaTagsModel {
  name: string;
  size: number;
  details: {
    format: string;
    quantization_level: string;
    parameter_size: string;
    families?: string[];
  };
  modified_at: string;
}
