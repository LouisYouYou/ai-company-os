# Local AI 驗收測試報告

測試日期：2026-12-07  
測試環境：MacBook Pro M5 24GB，Ollama v0.35.1，Next.js dev server 127.0.0.1:3100

---

## 驗收場景結果

| 編號 | 場景 | 結果 | 備註 |
|------|------|------|------|
| T01 | Ollama health API online=true | ✅ PASS | 124ms |
| T02 | /api/ollama/models 相容模型清單 | ✅ PASS | 56ms |
| T03 | Ollama 繁體中文摘要任務 | ✅ PASS | 125s（Qwen3 thinking mode，300s timeout） |
| T04 | Structured Output JSON 分類 | ✅ PASS | 83s（Qwen3 thinking mode，300s timeout） |
| T05 | /api/ollama/embed 1024 維向量 | ✅ PASS | 842ms |
| T06 | AUTO 路由：readonly + 文件關鍵字 | ✅ PASS | 49ms，taskId 正確回傳 |
| T07 | local_only=true 任務建立 | ✅ PASS | local_only 欄位正確儲存 |
| T08 | Ollama + modify → HTTP 403 | ✅ PASS | 安全邊界正確阻擋 |
| T09 | AUTO modify → Claude（非 Ollama） | ✅ PASS | 任務建立驗證 |
| T10 | 品質門禁：tsc 0 + lint 0 + 16/16 | ✅ PASS | 全數通過 |

**最終結果：10/10 ✅**

---

## 瀏覽器 UI 驗收

| 項目 | 結果 |
|------|------|
| TaskForm AI 引擎選擇（4 個選項） | ✅ |
| OLLAMA 選擇後顯示本地模型下拉 | ✅ |
| Local-only checkbox 顯示 | ✅ |
| Settings → OllamaStatusPanel Online badge | ✅ |
| OllamaStatusPanel 模型清單（18 安裝 / 16 相容） | ✅ |
| OllamaStatusPanel 目前載入中模型 + 卸載按鈕 | ✅ |
| TaskList OLLAMA badge | ✅ |
| TaskDetail Ollama token metrics 面板 | ✅ |

---

## 安全邊界驗收

| 規則 | 驗證方式 | 結果 |
|------|---------|------|
| baseUrl 鎖定 127.0.0.1 | 程式碼審查 | ✅ |
| local_only 禁止 fallback | hybridRouter.ts 分支審查 | ✅ |
| modify 模式 → 403 | T08 實測 | ✅ |
| 無 shell 執行 | 程式碼審查（純 fetch） | ✅ |
| Embedding scope 隔離 | API 回傳 scope 欄位 | ✅ |

---

## Benchmark 摘要（詳見 OLLAMA-BENCHMARK.md）

| 模型 | 相容性 | 平均 tok/s | 備註 |
|------|--------|-----------|------|
| qwen3.5:latest | ✅ | 19.5 | 通用任務推薦 |
| qwen2.5-coder:7b | ✅ | 24.7 | 程式碼分析推薦 |
| qwen3:14b | ✅ | 12.0 | 技術研究推薦 |
| qwen3-embedding:0.6b | ✅ | - | Embedding 推薦 |
| qwen3.5:9b-mlx | ❌ | 17.5 | safetensors，長回應超時 |
| zoo-qwen35-9b | ❌ | 18.1 | safetensors，長回應超時 |

---

## 已修復問題

1. **T03/T04 timeout（300s）**：Qwen3 thinking mode 生成時間較長（實測 83-125s），測試 timeout 從 120s 提升至 300s
2. **T06-T09 SyntaxError**：`/api/tasks/[id]` 路由使用 PATCH 方法，測試腳本誤用 POST → 改為 `apiPatch` helper
3. **chat route req.signal**：加入 `req.signal` 傳遞，確保客戶端中斷能正確傳播至 Ollama，避免 zombie 請求佔用 concurrencyGate slot

---

## 備註

- T03/T04 均使用 qwen3.5:latest（6.6GB gguf），thinking mode 開啟，回應時間 83-125s 為正常範圍
- concurrencyGate MAX_CONCURRENT=1 確保 Ollama 不過載
- 整合測試總耗時 ~3.5 分鐘（主要為 T03+T04 Ollama 推論時間）
