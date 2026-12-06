# AI Company OS — Web Dashboard

**Phase 7** · Local CEO Executive Dashboard  
Next.js 16.5 · TypeScript strict · Tailwind v4 · shadcn/ui

---

## 快速啟動

```bash
cd ~/Desktop/ai-company-os
npm run dev
# 開啟 http://127.0.0.1:3100
```

> **安全限制**：Dashboard 僅監聽 `127.0.0.1:3100`，不公開至網路。

---

## 11 個頁面

| 路由 | 頁面 | 說明 |
|---|---|---|
| `/dashboard` | Executive Dashboard | 公司全覽指標 |
| `/organization` | 組織架構 | CEO + 11 部門 |
| `/agents` | AI Agents | 81 Claude + 1 Codex |
| `/projects` | 專案管理 | 4 個登錄專案 |
| `/clients` | 客戶 CRM | 客戶檔案、BANT |
| `/proposals` | 商業提案 | 提案管理 |
| `/quotations` | 報價單 | 費用明細 |
| `/tasks` | 任務中心 | CEO 核准流程 |
| `/quality` | 品質 & 安全 | 4 道品質門禁 |
| `/costs` | 成本 & 報告 | 費率參考 |
| `/settings` | 系統設定 | 路徑、CLI 版本 |

---

## 資料來源

所有資料從本機檔案讀取，不連接外部 API：

- `~/.ai-company/` — 公司資料（Markdown + YAML Front Matter）
- `~/.claude/agents/` — 81 個 Claude Agents
- `~/.claude/skills/` — 34 個 Skills
- `~/.codex/agents/` — Codex Agents
- `~/.ai-company/tasks.db` — SQLite 任務佇列（自動建立）

---

## 開發指令

```bash
npm run dev          # 開發伺服器（127.0.0.1:3100）
npm run build        # Production build
npm run type-check   # TypeScript 型別檢查
npm run lint         # ESLint
```

---

## 安全邊界

- 不修改 chweb、CTalk、AI-Second-Brain 程式碼
- 不覆蓋既有 `~/.ai-company/` 資料
- 不自動 commit/push/deploy
- 不在前端顯示 API Key 或 Token
- 程式碼修改任務需 CEO 明確核准
- 每次核准僅適用當次操作

詳見 [SECURITY.md](./SECURITY.md)
