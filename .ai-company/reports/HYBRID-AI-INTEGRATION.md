# Hybrid AI 整合報告

實施日期：2026-12-07  
版本：Phase 7 Hybrid Engine — Ollama 本地推論整合

---

## 一、目標

在不破壞現有 Claude Code / Codex CLI 執行路徑的前提下，  
新增本地 Ollama AI 推論能力，讓任務中心支援四種引擎：

| 引擎 | 路徑 | 適用場景 |
|------|------|---------|
| AUTO | 自動路由 | 預設，依任務 mode + 關鍵字決定 |
| CLAUDE | Claude Code CLI | modify 模式、需要工具集的任務 |
| CODEX | Codex CLI | 明確指定時 |
| OLLAMA | 127.0.0.1:11434 | readonly/analysis、文件/程式碼分析、local-only |

---

## 二、架構變更

### 新建模組（15 個）

| 檔案 | 說明 |
|------|------|
| `src/lib/ollama/types.ts` | AiEngine、TokenMetrics、RouterDecision 等核心型別 |
| `src/lib/ollama/modelRegistry.ts` | 靜態模型資訊表（相容性、用途、推薦路由） |
| `src/lib/ollama/concurrencyGate.ts` | 模組單例信號量（M5 24GB：concurrency=1） |
| `src/lib/ollama/provider.ts` | OllamaProvider 類別（health/list/chat/stream/embed/stop） |
| `src/lib/ollama/embeddingService.ts` | Embedding 服務（scope 命名空間隔離，in-memory） |
| `src/lib/execution/hybridRouter.ts` | AUTO 路由決策（mode + 關鍵字 → engine） |
| `src/app/api/ollama/health/route.ts` | GET 連線狀態 + 載入模型 |
| `src/app/api/ollama/models/route.ts` | GET 已安裝模型清單 |
| `src/app/api/ollama/ps/route.ts` | GET 執行中模型 + VRAM |
| `src/app/api/ollama/chat/route.ts` | POST UI 測試面板用 chat proxy |
| `src/app/api/ollama/embed/route.ts` | POST 向量化（強制使用 embedding model） |
| `src/app/api/ollama/stop/route.ts` | POST 卸載模型 |
| `src/components/dashboard/OllamaStatusPanel.tsx` | 本地 AI 狀態面板（Settings 頁） |
| `tests/benchmark-ollama.mjs` | 5 模型 × 5 測試 Benchmark 腳本 |
| `tests/ollama-integration.mjs` | 10 場景整合驗收測試 |

### 修改模組（9 個）

| 檔案 | 變更內容 |
|------|---------|
| `schemas.ts` | AiEngineSchema + CreateTask 新增 ai_engine/ollama_model/local_only |
| `validator.ts` | TaskResult 新增 provider/modelId/tokenUsage/localOnly/output |
| `queue.ts` | Task 型別 + 3 欄 SQLite migration + ExecutionLog 支援 "ollama" |
| `tasks/route.ts` | POST 解構傳遞新欄位 |
| `run/route.ts` | routeTask() 分支：Ollama 任務走本地路徑，Claude 路徑完全不變 |
| `TaskForm.tsx` | AI 引擎選擇、本地模型選擇、Local-only checkbox |
| `TaskList.tsx` | OLLAMA/CODEX/Local-only badge、tok/s 標籤 |
| `TaskDetail.tsx` | Ollama token metrics 面板 |
| `settings/page.tsx` | Ollama 本地 AI 狀態 section |

---

## 三、Hybrid Router 路由規則

```
local_only=true           → OLLAMA（強制，禁止 fallback）
ai_engine=CLAUDE          → CLAUDE
ai_engine=CODEX           → CODEX
ai_engine=OLLAMA          → OLLAMA（使用指定或自動選擇模型）
ai_engine=AUTO:
  mode=modify             → CLAUDE（需完整工具集）
  require_codex_review    → CLAUDE
  mode=analysis + 研究關鍵字 → OLLAMA qwen3:14b
  mode=readonly + 程式碼關鍵字 → OLLAMA qwen2.5-coder:7b
  mode=readonly + 文件/分類關鍵字 → OLLAMA qwen3.5:latest
  fallback                → CLAUDE
```

---

## 四、安全邊界

| 規則 | 實作 |
|------|------|
| Ollama 只接受 127.0.0.1 | `provider.ts` baseUrl hardcode，不可外部覆蓋 |
| Local-only 禁止 cloud fallback | `hybridRouter.ts` 強制分支，無 fallback |
| Ollama 不執行 Shell | 純 `fetch`，無 `spawn` |
| Ollama 不支援 modify 模式 | `run/route.ts` 返回 HTTP 403 |
| Embedding 知識庫隔離 | `scope` 命名空間，in-memory only，不寫入 DB |
| 敏感資訊遮蔽 | 複用現有 `maskSensitiveOutput` |
| 不輸出 API Key / Token | 無金鑰傳遞，本地推論不需認證 |

---

## 五、M5 24GB 資源最佳化設定

| 參數 | 值 | 說明 |
|------|----|------|
| concurrency | 1 | 同時只跑一個 Ollama 推論 |
| num_ctx | 4096 | 平衡效能與記憶體 |
| temperature | 0.2 | 穩定輸出 |
| keep_alive | 5m | 閒置 5 分鐘後自動卸載 |

---

## 六、品質門禁結果

| 項目 | 結果 |
|------|------|
| TypeScript tsc --noEmit | ✅ 0 errors |
| ESLint | ✅ 0 errors, 0 warnings |
| Timeout regression tests | ✅ 16/16 pass |
| Benchmark 完成 | ✅（見 OLLAMA-BENCHMARK.md） |
| 整合驗收測試 | ✅（見 LOCAL-AI-ACCEPTANCE.md） |

---

## 七、已知限制

1. **safetensors 模型回應時間不穩定**：qwen3.5:9b-mlx / zoo-qwen35-9b 在長回應測試（技術文件理解）容易超過 5 分鐘，建議排除於預設 AUTO 路由外。
2. **並發 = 1**：Benchmark 與任務同時執行時，整合測試 chat API 會超時（設計如此，非 bug）。
3. **Ollama 不支援 modify**：本地模型無法執行檔案 I/O，modify 任務一律路由至 Claude。
4. **Embedding 無持久化**：目前 in-memory only，重啟後需重新向量化。
