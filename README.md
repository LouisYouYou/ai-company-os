# AI Company OS

[![CI](https://github.com/LouisYouYou/ai-company-os/actions/workflows/ci.yml/badge.svg)](https://github.com/LouisYouYou/ai-company-os/actions/workflows/ci.yml)

**AI 驅動的公司作業系統** — 以 Claude Code、MCP、Ollama 驅動的多代理任務中心與 CEO 核准工作流

Next.js 16.5 · TypeScript strict · Tailwind v4 · shadcn/ui · SQLite (better-sqlite3)

---

## 截圖

### Executive Dashboard
![Executive Dashboard](docs/screenshot-dashboard.png)

### 任務中心（CEO 核准工作流）
![任務中心](docs/screenshot-tasks.png)

---

## 核心功能

### 任務中心 — Execution Engine
- **三種工作模式**：`readonly`（唯讀分析）、`analysis`（深度分析）、`modify`（程式碼修改）
- **CEO 核准工作流**：modify 任務需 CEO 明確核准才能執行
- **Claude Code CLI 整合**：非互動式背景執行，支援即時日誌串流
- **驗收驗證**：`exit 0 ≠ 任務完成`，modify 模式需有實際檔案變更才算驗收通過
- **變更追蹤**：`git status --porcelain --untracked-files=all` 快照比對，自動列出 changedFiles
- **狀態機**：`DRAFT → PENDING_APPROVAL → QUEUED → RUNNING → COMPLETED / FAILED / BLOCKED`

### Dashboard 全覽
| 路由 | 頁面 | 說明 |
|---|---|---|
| `/dashboard` | Executive Dashboard | 公司全覽指標（部門、Agents、專案、營收） |
| `/organization` | 組織架構 | CEO + 11 部門 |
| `/agents` | AI Agents | 82 個 Agents（Claude 81 + Codex 1） |
| `/projects` | 專案管理 | 4 個登錄專案 |
| `/clients` | 客戶 CRM | 客戶檔案、BANT 評分 |
| `/proposals` | 商業提案 | 提案管理 |
| `/quotations` | 報價管理 | 費用明細 |
| `/tasks` | 任務中心 | CEO 核准 + 執行引擎 |
| `/quality` | 品質 & 安全 | 4 道品質門禁（TypeScript → Codex → CEO） |
| `/costs` | 成本 & 報告 | 費率參考 |
| `/settings` | 系統設定 | 路徑、CLI 版本 |

---

## 快速啟動

```bash
git clone https://github.com/LouisYouYou/ai-company-os.git
cd ai-company-os
npm install
npm run dev
# 開啟 http://127.0.0.1:3100
```

> **安全限制**：Dashboard 僅監聽 `127.0.0.1:3100`，不公開至外部網路。

---

## 資料來源

所有資料從本機檔案讀取，不連接外部 API：

| 路徑 | 內容 |
|---|---|
| `~/.ai-company/` | 公司資料（Markdown + YAML Front Matter） |
| `~/.claude/agents/` | 81 個 Claude Agents |
| `~/.claude/skills/` | 34 個 Skills |
| `~/.codex/agents/` | Codex Agents |
| `.ai-company/tasks.db` | SQLite 任務佇列（自動建立，不 commit） |

---

## 技術架構

```
src/
├── app/
│   ├── (dashboard)/          # 11 個 Dashboard 頁面
│   └── api/
│       └── tasks/[id]/run/   # Execution Engine API
├── lib/
│   └── execution/
│       ├── validator.ts       # 快照比對、模式驗收邏輯
│       ├── queue.ts           # SQLite 任務佇列、狀態機
│       ├── bridge.ts          # Claude Code CLI 橋接（child_process）
│       ├── whitelist.ts       # CLI 指令白名單
│       └── processManager.ts  # 背景行程管理
└── components/dashboard/
    └── TaskDetail.tsx         # ExecutionResultPanel（驗收結果視覺化）
```

---

## 開發指令

```bash
npm run dev          # 開發伺服器（127.0.0.1:3100）
npm run build        # Production build
npm run lint         # ESLint
npx tsc --noEmit     # TypeScript 型別檢查
```

---

## 安全邊界

- 不修改 chweb、CTalk、AI-Second-Brain 等業務程式碼
- 不覆蓋既有 `~/.ai-company/` 資料
- 不自動 commit / push / deploy
- 不在前端顯示 API Key 或 Token
- modify 任務需 CEO 明確核准，每次核准僅適用當次操作
- `--allowedTools` 選擇性解鎖寫檔工具，不使用 `--dangerously-skip-permissions`

詳見 [SECURITY.md](./SECURITY.md)
