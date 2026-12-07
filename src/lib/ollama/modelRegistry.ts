import type { OllamaModelInfo } from "./types";

// Static registry of known models for the Hybrid Router.
// Benchmark confirmed 2026-12-07 (see .ai-company/reports/OLLAMA-BENCHMARK.md):
//   qwen3.5:latest 19.5 tok/s, qwen2.5-coder:7b 24.7 tok/s, qwen3:14b 12 tok/s
// safetensors/nvfp4 models work at ~17-18 tok/s but timeout on long responses
// (5-min limit) → marked isCompatible: false, excluded from AUTO routing.

export interface ModelRegistryEntry extends OllamaModelInfo {
  purpose: "general" | "code" | "research" | "embedding";
  defaultFor?: string[];  // task modes / routing categories
  recommended?: boolean;
  benchmarkTps?: number;  // confirmed tok/s from OLLAMA-BENCHMARK.md
}

export const MODEL_REGISTRY: ModelRegistryEntry[] = [
  {
    name: "qwen3.5:latest",
    size: 6_600_000_000,
    format: "gguf",
    quantization: "Q4_K_M",
    contextLength: 32768,
    capabilities: ["chat", "reasoning", "chinese"],
    isCompatible: true,
    purpose: "general",
    defaultFor: ["readonly", "summary", "classify", "document"],
    recommended: true,
    benchmarkTps: 19.5,
  },
  {
    name: "qwen2.5-coder:7b",
    size: 4_700_000_000,
    format: "gguf",
    quantization: "Q4_K_M",
    contextLength: 32768,
    capabilities: ["chat", "code", "reasoning"],
    isCompatible: true,
    purpose: "code",
    defaultFor: ["code-analysis", "code-explain"],
    recommended: true,
    benchmarkTps: 24.7,
  },
  {
    name: "qwen3:14b",
    size: 9_300_000_000,
    format: "gguf",
    quantization: "Q4_K_M",
    contextLength: 32768,
    capabilities: ["chat", "reasoning", "research", "chinese"],
    isCompatible: true,
    purpose: "research",
    defaultFor: ["analysis", "deep-research"],
    recommended: true,
    benchmarkTps: 12.0,
  },
  {
    name: "qwen3-embedding:0.6b",
    size: 600_000_000,
    format: "gguf",
    quantization: "Q8_0",
    contextLength: 8192,
    capabilities: ["embedding"],
    isCompatible: true,
    purpose: "embedding",
    recommended: true,
  },
  {
    name: "qwen3.5:9b-mlx",
    size: 8_900_000_000,
    format: "safetensors",
    quantization: "nvfp4",
    contextLength: 32768,
    capabilities: ["chat"],
    isCompatible: false,  // benchmark pending — safetensors may not work with /api/chat
    experimental: true,
    purpose: "general",
  },
  {
    name: "zoo-qwen35-9b:latest",
    size: 8_900_000_000,
    format: "safetensors",
    quantization: "nvfp4",
    contextLength: 32768,
    capabilities: ["chat"],
    isCompatible: false,
    experimental: true,
    purpose: "general",
  },
];

// Routing shortcuts — used by hybridRouter.ts
export const ROUTING_DEFAULTS = {
  general:   "qwen3.5:latest",
  code:      "qwen2.5-coder:7b",
  research:  "qwen3:14b",
  embedding: "qwen3-embedding:0.6b",
};

export const EMBEDDING_MODEL = "qwen3-embedding:0.6b";

export function getCompatibleModels(): ModelRegistryEntry[] {
  return MODEL_REGISTRY.filter((m) => m.isCompatible);
}

export function getModelByName(name: string): ModelRegistryEntry | undefined {
  return MODEL_REGISTRY.find((m) => m.name === name);
}

/** Update compatibility flag after benchmark results are known */
export function markCompatibility(modelName: string, compatible: boolean): void {
  const entry = MODEL_REGISTRY.find((m) => m.name === modelName);
  if (entry) entry.isCompatible = compatible;
}
