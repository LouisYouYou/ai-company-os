import type { Task } from "@/lib/execution/queue";
import type { RouterDecision } from "@/lib/ollama/types";
import { ROUTING_DEFAULTS, getCompatibleModels } from "@/lib/ollama/modelRegistry";

// Keywords that steer towards Ollama sub-engines
const CODE_KEYWORDS = /程式碼|code|function|bug|error|typescript|javascript|python|api|debug|refactor/i;
const RESEARCH_KEYWORDS = /研究|分析|investigate|analysis|report|compare|survey|deep/i;
const DOCUMENT_KEYWORDS = /摘要|summary|文件|document|classify|分類|draft|translation/i;

/**
 * Determine which engine should handle a task.
 * Returns a RouterDecision with the resolved (non-AUTO) engine.
 */
export function routeTask(task: Task): RouterDecision {
  // Rule 1: local_only forces OLLAMA regardless of mode
  if (task.local_only) {
    const compatibleModels = getCompatibleModels();
    if (compatibleModels.length === 0) {
      // local_only but no compatible models — this is a hard error, not a fallback
      return {
        engine: "OLLAMA",
        modelId: ROUTING_DEFAULTS.general,
        reason: "local_only=true 但目前無相容的本地模型（Benchmark 未完成或所有模型不相容）",
        isLocal: true,
      };
    }
    return {
      engine: "OLLAMA",
      modelId: selectOllamaModel(task),
      reason: "local_only=true：強制使用本地模型，不允許 Cloud fallback",
      isLocal: true,
    };
  }

  // Rule 2: explicit non-AUTO engine — respect user's selection
  const engine = task.ai_engine ?? "AUTO";
  if (engine === "CLAUDE") {
    return { engine: "CLAUDE", reason: "用戶明確指定 Claude", isLocal: false };
  }
  if (engine === "CODEX") {
    return { engine: "CODEX", reason: "用戶明確指定 Codex", isLocal: false };
  }
  if (engine === "OLLAMA") {
    return {
      engine: "OLLAMA",
      modelId: task.ollama_model ?? selectOllamaModel(task),
      reason: `用戶明確指定 Ollama${task.ollama_model ? ` (${task.ollama_model})` : ""}`,
      isLocal: true,
    };
  }

  // Rule 3: AUTO routing logic
  // modify mode always requires Claude (file I/O + quality gates)
  if (task.mode === "modify" || task.require_codex_review) {
    return {
      engine: "CLAUDE",
      reason: `AUTO: mode=${task.mode} 需要 Claude（修改任務需要完整工具集）`,
      isLocal: false,
    };
  }

  // analysis mode: check if research keywords → Ollama qwen3:14b, else Claude
  if (task.mode === "analysis") {
    const text = `${task.title} ${task.description ?? ""}`;
    if (RESEARCH_KEYWORDS.test(text)) {
      const compatibleModels = getCompatibleModels();
      const hasResearch = compatibleModels.some((m) => m.purpose === "research");
      if (hasResearch) {
        return {
          engine: "OLLAMA",
          modelId: ROUTING_DEFAULTS.research,
          reason: `AUTO: analysis + 研究關鍵字 → Ollama ${ROUTING_DEFAULTS.research}`,
          isLocal: true,
        };
      }
    }
    return { engine: "CLAUDE", reason: "AUTO: analysis 模式 fallback → Claude", isLocal: false };
  }

  // readonly mode: check keywords for local routing
  if (task.mode === "readonly") {
    const text = `${task.title} ${task.description ?? ""}`;
    const compatibleModels = getCompatibleModels().filter((m) => m.purpose !== "embedding");

    if (compatibleModels.length > 0) {
      if (CODE_KEYWORDS.test(text)) {
        return {
          engine: "OLLAMA",
          modelId: ROUTING_DEFAULTS.code,
          reason: `AUTO: readonly + 程式碼關鍵字 → Ollama ${ROUTING_DEFAULTS.code}`,
          isLocal: true,
        };
      }
      if (DOCUMENT_KEYWORDS.test(text)) {
        return {
          engine: "OLLAMA",
          modelId: ROUTING_DEFAULTS.general,
          reason: `AUTO: readonly + 文件/分類關鍵字 → Ollama ${ROUTING_DEFAULTS.general}`,
          isLocal: true,
        };
      }
    }
  }

  // Default fallback: Claude handles anything unmatched
  return { engine: "CLAUDE", reason: "AUTO: 預設 fallback → Claude", isLocal: false };
}

function selectOllamaModel(task: Task): string {
  if (task.ollama_model) return task.ollama_model;
  const text = `${task.title} ${task.description ?? ""}`;
  if (CODE_KEYWORDS.test(text)) return ROUTING_DEFAULTS.code;
  if (RESEARCH_KEYWORDS.test(text)) return ROUTING_DEFAULTS.research;
  return ROUTING_DEFAULTS.general;
}
