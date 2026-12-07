import type {
  OllamaChatRequest,
  OllamaChatResponse,
  OllamaHealthStatus,
  OllamaModelInfo,
  OllamaTagsModel,
  TokenMetrics,
} from "./types";
import { EMBEDDING_MODEL } from "./modelRegistry";

// baseUrl is hardcoded — Ollama must only be accessible locally.
// Never expose this port to the network.
const BASE_URL = "http://127.0.0.1:11434";

const DEFAULT_OPTIONS = {
  num_ctx: 4096,
  temperature: 0.2,
  keep_alive: "5m",
};

export class OllamaProvider {
  private readonly baseUrl = BASE_URL;

  async health(): Promise<OllamaHealthStatus> {
    try {
      const [tagsRes, psRes] = await Promise.all([
        this.fetchWithTimeout(`${this.baseUrl}/api/tags`, {}, 5000),
        this.fetchWithTimeout(`${this.baseUrl}/api/ps`, {}, 5000),
      ]);

      // tagsRes is used only to confirm Ollama is reachable (online = tagsRes.ok)
      const isOnline = tagsRes.ok;
      const ps = psRes.ok ? await psRes.json() : { models: [] };

      return {
        online: isOnline,
        baseUrl: this.baseUrl,
        loadedModels: (ps.models ?? []).map((m: { name: string; size_vram: number; expires_at: string }) => ({
          name: m.name,
          size_vram: m.size_vram ?? 0,
          expires_at: m.expires_at ?? "",
        })),
        checkedAt: new Date().toISOString(),
      };
    } catch {
      return {
        online: false,
        baseUrl: this.baseUrl,
        loadedModels: [],
        checkedAt: new Date().toISOString(),
      };
    }
  }

  async listModels(): Promise<OllamaModelInfo[]> {
    const res = await this.fetchWithTimeout(`${this.baseUrl}/api/tags`, {}, 10000);
    if (!res.ok) throw new Error(`Ollama /api/tags HTTP ${res.status}`);
    const data = await res.json() as { models: OllamaTagsModel[] };
    return (data.models ?? []).map((m) => ({
      name: m.name,
      size: m.size,
      format: m.details?.format ?? "unknown",
      quantization: m.details?.quantization_level ?? "unknown",
      contextLength: 32768,
      capabilities: inferCapabilities(m),
      isCompatible: isGgufCompatible(m),
      experimental: !isGgufCompatible(m),
    }));
  }

  async listRunning(): Promise<{ name: string; size_vram: number; expires_at: string }[]> {
    const res = await this.fetchWithTimeout(`${this.baseUrl}/api/ps`, {}, 5000);
    if (!res.ok) return [];
    const data = await res.json() as { models?: Array<{ name: string; size_vram: number; expires_at: string }> };
    return data.models ?? [];
  }

  async chat(
    request: OllamaChatRequest,
    signal?: AbortSignal
  ): Promise<{ content: string; thinking?: string; metrics: TokenMetrics }> {
    const body: OllamaChatRequest = {
      ...request,
      stream: false,
      options: { ...DEFAULT_OPTIONS, ...request.options },
    };

    const res = await this.fetchWithTimeout(
      `${this.baseUrl}/api/chat`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal,
      },
      300_000
    );

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Ollama /api/chat HTTP ${res.status}: ${errText.slice(0, 200)}`);
    }

    const data = await res.json() as OllamaChatResponse;
    const content = data.message?.content ?? "";
    const thinking = data.message?.thinking;

    return { content, thinking, metrics: this.parseTokenMetrics(data) };
  }

  async *chatStream(
    request: OllamaChatRequest,
    signal?: AbortSignal
  ): AsyncGenerator<string> {
    const body: OllamaChatRequest = {
      ...request,
      stream: true,
      options: { ...DEFAULT_OPTIONS, ...request.options },
    };

    const res = await this.fetchWithTimeout(
      `${this.baseUrl}/api/chat`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal,
      },
      300_000
    );

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Ollama stream HTTP ${res.status}: ${errText.slice(0, 200)}`);
    }

    const reader = res.body?.getReader();
    if (!reader) return;

    const decoder = new TextDecoder();
    let buffer = "";

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const chunk = JSON.parse(line) as { message?: { content?: string }; done?: boolean };
            if (chunk.message?.content) yield chunk.message.content;
            if (chunk.done) return;
          } catch { /* skip malformed line */ }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  async embed(input: string | string[], signal?: AbortSignal): Promise<Float32Array[]> {
    const inputs = Array.isArray(input) ? input : [input];
    const body = {
      model: EMBEDDING_MODEL,
      input: inputs,
      options: { num_ctx: 8192 },
    };

    const res = await this.fetchWithTimeout(
      `${this.baseUrl}/api/embed`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal,
      },
      60_000
    );

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Ollama /api/embed HTTP ${res.status}: ${errText.slice(0, 200)}`);
    }

    const data = await res.json() as { embeddings: number[][] };
    return (data.embeddings ?? []).map((vec) => new Float32Array(vec));
  }

  async stopModel(name: string): Promise<void> {
    try {
      await fetch(`${this.baseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: name, messages: [], keep_alive: "0" }),
      });
    } catch { /* best-effort unload */ }
  }

  private async fetchWithTimeout(
    url: string,
    init: RequestInit,
    timeoutMs: number
  ): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    // If a parent signal was passed, chain it
    if (init.signal) {
      const parentSignal = init.signal as AbortSignal;
      parentSignal.addEventListener("abort", () => controller.abort(), { once: true });
    }

    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  private parseTokenMetrics(data: OllamaChatResponse): TokenMetrics {
    const promptTokens = data.prompt_eval_count ?? 0;
    const completionTokens = data.eval_count ?? 0;
    const totalDurationMs = data.total_duration ? data.total_duration / 1e6 : 0;
    const loadDurationMs = data.load_duration ? data.load_duration / 1e6 : 0;
    const tokensPerSecond =
      data.eval_count && data.eval_duration
        ? (data.eval_count / data.eval_duration) * 1e9
        : 0;

    return {
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens,
      tokensPerSecond: Math.round(tokensPerSecond * 10) / 10,
      totalDurationMs: Math.round(totalDurationMs),
      loadDurationMs: Math.round(loadDurationMs),
    };
  }
}

// Module-level singleton — avoids creating multiple provider instances per request
let _instance: OllamaProvider | null = null;

export function getOllamaProvider(): OllamaProvider {
  if (!_instance) _instance = new OllamaProvider();
  return _instance;
}

function isGgufCompatible(m: OllamaTagsModel): boolean {
  const fmt = (m.details?.format ?? "").toLowerCase();
  return fmt === "gguf" || fmt === "" || !m.details?.format;
}

function inferCapabilities(m: OllamaTagsModel): string[] {
  const caps: string[] = ["chat"];
  const name = m.name.toLowerCase();
  if (name.includes("coder") || name.includes("code")) caps.push("code");
  if (name.includes("embed")) caps.push("embedding");
  return caps;
}
