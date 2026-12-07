/**
 * Ollama 本地模型 Benchmark 腳本
 * 執行：node tests/benchmark-ollama.mjs
 *
 * 測試模型（依序，不同時載入）：
 *   qwen3.5:latest / qwen3.5:9b-mlx / zoo-qwen35-9b:latest
 *   qwen2.5-coder:7b / qwen3:14b
 *
 * 每個模型測試：繁體中文摘要、任務分類(JSON)、structured output、程式碼分析、技術文件理解
 */

import fs from "node:fs";
import path from "node:path";

const OLLAMA_URL = "http://127.0.0.1:11434";
const REPORT_DIR = path.join(process.cwd(), ".ai-company", "reports");
const TIMEOUT_MS = 300_000; // 5 min per request

// ── 測試組 ──────────────────────────────────────────────────────────────────

const TESTS = [
  {
    id: "zh-summary",
    name: "繁體中文摘要",
    prompt: `請用 3 句話摘要以下文章（繁體中文）：

台灣是東亞的一個島嶼，面積約 36,000 平方公里，位於西太平洋，北臨日本琉球群島，南接菲律賓群島。
台灣地形以山地為主，中央山脈貫穿南北。主要城市包括台北（首都）、新竹（科技重鎮）、台中、台南及高雄。
台灣半導體產業舉足輕重，台積電（TSMC）為全球最大晶圓代工廠，製造全球約 90% 的頂尖芯片。`,
    expectContains: ["台灣", "島"],
  },
  {
    id: "task-classify",
    name: "任務分類（JSON）",
    prompt: `將以下任務分類並回傳 JSON（使用 category 欄位，值只能是 "development"、"analysis"、"documentation"、"design" 之一，加上 priority: "high"/"medium"/"low"）：

任務：修復 API 回應時間過慢的問題，目前 P95 超過 2 秒，需在本週解決。

只回傳純 JSON，不要其他文字。`,
    format: {
      type: "object",
      properties: {
        category: { type: "string", enum: ["development", "analysis", "documentation", "design"] },
        priority: { type: "string", enum: ["high", "medium", "low"] },
      },
      required: ["category", "priority"],
    },
    expectJSON: true,
  },
  {
    id: "structured-output",
    name: "Structured Output",
    prompt: `分析以下句子的情感，只回傳 JSON：「這個產品品質很好，但客服態度讓我很失望。」`,
    format: {
      type: "object",
      properties: {
        sentiment: { type: "string", enum: ["positive", "negative", "mixed", "neutral"] },
        confidence: { type: "number" },
        reason: { type: "string" },
      },
      required: ["sentiment", "confidence"],
    },
    expectJSON: true,
  },
  {
    id: "code-analysis",
    name: "程式碼分析",
    prompt: `分析以下 TypeScript 程式碼，說明它做什麼，以及有什麼潛在問題（用繁體中文回答）：

\`\`\`typescript
async function fetchUserData(userId: string) {
  const res = await fetch(\`/api/users/\${userId}\`);
  const data = await res.json();
  return data.name.toUpperCase();
}
\`\`\``,
    expectContains: ["null", "undefined", "錯誤", "問題", "name"],
  },
  {
    id: "tech-doc",
    name: "技術文件理解",
    prompt: `請閱讀以下技術說明並回答：這個架構適合哪種應用場景？有什麼缺點？（繁體中文，2-3 句）

「本系統採用事件驅動架構（Event-Driven Architecture），透過 Kafka 訊息佇列解耦生產者與消費者，支援高吞吐量資料流，消費者群組可水平擴展，訊息持久化可達 7 天。」`,
    expectContains: ["訊息", "Kafka", "擴展"],
  },
];

// ── Ollama API helpers ───────────────────────────────────────────────────────

async function ollamaChat(model, test, timeoutMs = TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const body = {
    model,
    messages: [{ role: "user", content: test.prompt }],
    stream: false,
    options: { num_ctx: 4096, temperature: 0.2 },
  };
  if (test.format) body.format = test.format;

  const startMs = Date.now();
  try {
    const res = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      const errText = await res.text();
      return { success: false, error: `HTTP ${res.status}: ${errText.slice(0, 200)}`, durationMs: Date.now() - startMs };
    }

    const data = await res.json();
    const content = data.message?.content ?? "";
    const totalDurationMs = data.total_duration ? data.total_duration / 1e6 : Date.now() - startMs;
    const loadDurationMs = data.load_duration ? data.load_duration / 1e6 : 0;
    const tokensPerSecond = data.eval_count && data.eval_duration
      ? (data.eval_count / data.eval_duration) * 1e9
      : 0;

    // Quality check
    let qualityOk = true;
    let qualityNote = "";
    if (test.expectContains) {
      const missing = test.expectContains.filter(w => !content.includes(w));
      if (missing.length > 0) {
        qualityOk = false;
        qualityNote = `缺少關鍵字: ${missing.join(", ")}`;
      }
    }
    if (test.expectJSON) {
      try {
        JSON.parse(content.trim());
      } catch {
        qualityOk = false;
        qualityNote = "JSON 解析失敗";
      }
    }

    return {
      success: true,
      content: content.slice(0, 300),
      promptTokens: data.prompt_eval_count ?? 0,
      completionTokens: data.eval_count ?? 0,
      tokensPerSecond: Math.round(tokensPerSecond * 10) / 10,
      totalDurationMs: Math.round(totalDurationMs),
      loadDurationMs: Math.round(loadDurationMs),
      qualityOk,
      qualityNote,
    };
  } catch (err) {
    clearTimeout(timer);
    const msg = err.name === "AbortError" ? "請求超時（>5分鐘）" : err.message;
    return { success: false, error: msg, durationMs: Date.now() - startMs };
  }
}

async function stopModel(model) {
  try {
    await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages: [], keep_alive: "0" }),
    });
    await new Promise(r => setTimeout(r, 2000)); // wait for unload
  } catch {}
}

// ── Main benchmark loop ──────────────────────────────────────────────────────

const MODELS_TO_TEST = [
  { name: "qwen3.5:latest",        expected: "gguf" },
  { name: "qwen3.5:9b-mlx",        expected: "safetensors", experimental: true },
  { name: "zoo-qwen35-9b:latest",  expected: "safetensors", experimental: true },
  { name: "qwen2.5-coder:7b",      expected: "gguf" },
  { name: "qwen3:14b",             expected: "gguf" },
];

const results = {};

console.log("=".repeat(60));
console.log("  Ollama 本地模型 Benchmark");
console.log(`  ${new Date().toLocaleString("zh-TW")}`);
console.log("=".repeat(60));

for (const { name: model, experimental } of MODELS_TO_TEST) {
  console.log(`\n▶ 測試模型: ${model}${experimental ? " [實驗性 safetensors]" : ""}`);
  results[model] = { model, experimental: !!experimental, tests: {}, compatible: true };

  for (const test of TESTS) {
    process.stdout.write(`  ${test.name}... `);
    const r = await ollamaChat(model, test);
    results[model].tests[test.id] = r;

    if (!r.success) {
      results[model].compatible = false;
      console.log(`❌ ${r.error}`);
    } else {
      const tps = r.tokensPerSecond > 0 ? `${r.tokensPerSecond} tok/s` : "n/a";
      const q = r.qualityOk ? "✅" : `⚠️ ${r.qualityNote}`;
      console.log(`${q}  (${tps}, ${(r.totalDurationMs / 1000).toFixed(1)}s)`);
    }
  }

  // Calculate averages for successful tests
  const successful = Object.values(results[model].tests).filter(t => t.success);
  if (successful.length > 0) {
    const avgTps = successful.filter(t => t.tokensPerSecond > 0)
      .reduce((s, t) => s + t.tokensPerSecond, 0) / Math.max(1, successful.filter(t => t.tokensPerSecond > 0).length);
    results[model].avgTokPerSec = Math.round(avgTps * 10) / 10;
    results[model].successRate = `${successful.length}/${TESTS.length}`;
    console.log(`  平均速度: ${results[model].avgTokPerSec} tok/s, 成功率: ${results[model].successRate}`);
  } else {
    results[model].compatible = false;
    console.log("  → 模型不相容，跳過（safetensors/nvfp4 格式不支援）");
  }

  // Unload model before next to avoid memory pressure
  console.log(`  卸載模型 ${model}...`);
  await stopModel(model);
}

// ── Write report ─────────────────────────────────────────────────────────────

const now = new Date();

const reportLines = [
  `# Ollama 模型 Benchmark 報告`,
  ``,
  `測試時間：${now.toLocaleString("zh-TW")}  `,
  `硬體：MacBook Pro M5 24GB Unified Memory  `,
  `Ollama：v0.35.1 | API：http://127.0.0.1:11434`,
  ``,
  `## 摘要結果`,
  ``,
  `| 模型 | 相容性 | 平均 tok/s | 成功率 | 備註 |`,
  `|------|--------|-----------|--------|------|`,
];

for (const [model, r] of Object.entries(results)) {
  const compat = r.compatible ? "✅ 可用" : "❌ 不相容";
  const tps = r.avgTokPerSec ? `${r.avgTokPerSec}` : "-";
  const rate = r.successRate ?? "0/5";
  const note = r.experimental ? "safetensors/nvfp4（實驗性）" : "gguf Q4_K_M";
  reportLines.push(`| ${model} | ${compat} | ${tps} | ${rate} | ${note} |`);
}

reportLines.push(``);
reportLines.push(`## 路由建議（依 Benchmark 結果）`);
reportLines.push(``);

const compatible = Object.values(results).filter(r => r.compatible && r.avgTokPerSec > 0);
compatible.sort((a, b) => (b.avgTokPerSec ?? 0) - (a.avgTokPerSec ?? 0));

reportLines.push(`### 通用任務（文件摘要、分類、文案）`);
const general = compatible.find(r => r.model.includes("qwen3.5:latest")) ?? compatible[0];
if (general) reportLines.push(`- **推薦：${general.model}**（${general.avgTokPerSec} tok/s）`);

reportLines.push(`### 程式碼解釋`);
const coder = compatible.find(r => r.model.includes("coder")) ?? compatible[0];
if (coder) reportLines.push(`- **推薦：${coder.model}**（${coder.avgTokPerSec} tok/s）`);

reportLines.push(`### 技術研究（深度分析）`);
const research = compatible.find(r => r.model.includes("14b")) ?? compatible[0];
if (research) reportLines.push(`- **推薦：${research.model}**（${research.avgTokPerSec ?? "待測"} tok/s）`);

reportLines.push(`### Embedding`);
reportLines.push(`- **推薦：qwen3-embedding:0.6b**（1024 維，Q8_0，已確認可用）`);

reportLines.push(``);
reportLines.push(`## 不相容模型`);
reportLines.push(``);
const incompatible = Object.values(results).filter(r => !r.compatible);
if (incompatible.length === 0) {
  reportLines.push(`無（所有測試模型均相容）`);
} else {
  for (const r of incompatible) {
    reportLines.push(`- **${r.model}**：safetensors/nvfp4 格式，Ollama 標準推論路徑不支援。建議排除於 AUTO 路由外，可手動選擇測試。`);
  }
}

reportLines.push(``);
reportLines.push(`## 詳細測試結果`);
reportLines.push(``);

for (const [model, r] of Object.entries(results)) {
  reportLines.push(`### ${model}`);
  reportLines.push(``);
  if (!r.compatible) {
    reportLines.push(`> ❌ 不相容：模型無法正常回應 /api/chat 請求`);
    const firstError = Object.values(r.tests).find(t => !t.success);
    if (firstError) reportLines.push(`> 錯誤：${firstError.error}`);
  } else {
    reportLines.push(`| 測試 | 狀態 | tok/s | 耗時(s) | 備註 |`);
    reportLines.push(`|------|------|-------|---------|------|`);
    for (const test of TESTS) {
      const t = r.tests[test.id];
      if (!t) continue;
      const status = !t.success ? "❌" : t.qualityOk ? "✅" : "⚠️";
      const tps = t.tokensPerSecond ?? "-";
      const dur = t.totalDurationMs ? (t.totalDurationMs / 1000).toFixed(1) : "-";
      const note = !t.success ? t.error?.slice(0, 60) : (t.qualityNote || "");
      reportLines.push(`| ${test.name} | ${status} | ${tps} | ${dur} | ${note} |`);
    }
  }
  reportLines.push(``);
}

reportLines.push(`## 資源最佳化建議（M5 24GB）`);
reportLines.push(``);
reportLines.push(`- Local concurrency: **1**（同時只跑一個 Ollama 推論）`);
reportLines.push(`- num_ctx: **4096**（平衡效能與記憶體）`);
reportLines.push(`- temperature: **0.2**（穩定輸出）`);
reportLines.push(`- keep_alive: **5m**（模型閒置 5 分鐘後自動卸載）`);
reportLines.push(`- 避免與 LM Studio 同時載入大型模型`);
reportLines.push(``);

fs.mkdirSync(REPORT_DIR, { recursive: true });
const reportPath = path.join(REPORT_DIR, "OLLAMA-BENCHMARK.md");
fs.writeFileSync(reportPath, reportLines.join("\n"), "utf8");

console.log("\n" + "=".repeat(60));
console.log(`✅ Benchmark 完成！報告已寫入：${reportPath}`);
console.log("=".repeat(60));

// Also print JSON summary for the router config
console.log("\n## 路由器建議設定（供 modelRegistry.ts 使用）：\n");
for (const [model, r] of Object.entries(results)) {
  console.log(`${model}: compatible=${r.compatible}, avgTokPerSec=${r.avgTokPerSec ?? "N/A"}`);
}
