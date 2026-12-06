# USER-GUIDE.md — AI Company OS Dashboard

## 啟動

```bash
cd ~/Desktop/ai-company-os
npm run dev
```

開啟瀏覽器：**http://127.0.0.1:3100**

---

## 頁面使用說明

### Executive Dashboard（`/dashboard`）
公司全覽。顯示 11 個部門、AI Agents 數量、專案狀態、安全問題計數、Phase 驗收歷史。

### 組織架構（`/organization`）
CEO 層 + 11 個部門卡片，包含各部門核心職責、適用專案、所屬 Agents。

### AI Agents（`/agents`）
列出所有 Claude Agents（`~/.claude/agents/`）與 Codex Agents（`~/.codex/agents/`），按部門分類。

### 專案管理（`/projects`）
顯示 4 個已登錄專案：chweb、ai-second-brain、CTalk、ai-company-os。

### 客戶 CRM（`/clients`）
客戶檔案、BANT 評分、財務狀況、文件清單。DEMO 客戶有明顯標記。

### 商業提案（`/proposals`）
提案管理，所有未核准提案皆標記 DEMO，不可自動發送。

### 報價單（`/quotations`）
費用明細（建置費/月費/年費），付款條件 30-40-30。正式報價需 CEO 核准方可發送。

### 任務中心（`/tasks`）

**建立任務：**
1. 填寫任務標題（必填）
2. 選擇工作模式：
   - **唯讀分析** — 不需核准，立即執行
   - **分析模式** — 不需核准，可產出報告
   - **程式碼修改** — 需 CEO 核准
3. 選擇目標專案與部門（可選）
4. 點擊「建立任務」

**核准任務（修改模式）：**
任務建立後狀態為 `PENDING_APPROVAL`，在任務清單點擊「CEO 核准」按鈕。

**任務狀態：**
```
DRAFT → PENDING_APPROVAL → QUEUED → RUNNING → REVIEWING → COMPLETED
                                                          → FAILED
```

### 品質 & 安全（`/quality`）
4 道品質門禁、Codex 嚴重度定義（BLOCKER/HIGH/MEDIUM/LOW）、活躍安全問題追蹤。

### 成本 & 報告（`/costs`）
費率參考（不含實際 API 用量，需手動查詢 Anthropic Console）。

### 系統設定（`/settings`）
系統路徑、CLI 版本（Node/npm/Claude/Codex）、安全規則。**不顯示任何憑證。**

---

## 注意事項

- **Claude API 用量**：無法從本機取得，需登入 console.anthropic.com 手動查詢
- **DEMO 資料**：客戶、提案、報價中的 DEMO 標記資料不代表真實客戶
- **任務執行**：目前 CLI 白名單僅含 `--version` 和 `--help`，擴充需修改 `src/lib/execution/whitelist.ts`
