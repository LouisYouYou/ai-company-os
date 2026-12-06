# ARCHITECTURE.md

## 技術棧

| 技術 | 版本 | 用途 |
|---|---|---|
| Next.js App Router | 16.5.0 | 核心框架 |
| TypeScript | strict | 類型安全 |
| Tailwind CSS | v4 | 樣式 |
| shadcn/ui (base-ui) | latest | 元件庫 |
| Zod | 4.6.7 | Schema 驗證 |
| gray-matter | latest | Markdown YAML 解析 |
| @iarna/toml | latest | TOML 解析（Codex agents）|
| better-sqlite3 | latest | 任務佇列 SQLite |
| next-themes | latest | 深色/淺色主題 |
| Lucide Icons | latest | 圖示 |

---

## 目錄結構

```
src/
├── app/
│   ├── layout.tsx                # Root layout (ThemeProvider)
│   ├── page.tsx                  # redirect("/dashboard")
│   ├── (dashboard)/
│   │   ├── layout.tsx            # Sidebar + main
│   │   └── {11 pages}/page.tsx
│   └── api/
│       ├── company/route.ts
│       ├── agents/route.ts
│       ├── clients/route.ts
│       ├── projects/route.ts
│       ├── tasks/route.ts
│       ├── tasks/[id]/route.ts
│       └── execute/route.ts
├── components/
│   ├── layout/                   # Sidebar, Header, ThemeToggle
│   ├── dashboard/                # MetricCard, StatusBadge, TaskForm, TaskList
│   └── ui/                       # shadcn/ui 元件
└── lib/
    ├── security/
    │   ├── pathGuard.ts          # 路徑防護（ALLOWED_ROOTS + symlink 檢查）
    │   └── secretMask.ts         # API Key/Token 遮罩
    ├── parsers/
    │   ├── markdown.ts           # gray-matter 解析器
    │   ├── toml.ts               # TOML 解析器
    │   └── schemas.ts            # Zod schema 定義
    ├── adapters/                 # 7 個資料 adapters
    ├── execution/
    │   ├── bridge.ts             # spawn() CLI 執行橋接
    │   ├── queue.ts              # SQLite 任務佇列
    │   └── whitelist.ts          # 指令白名單
    └── config.ts                 # 路徑常數
```

---

## 安全架構

### 路徑防護（pathGuard.ts）

```
ALLOWED_ROOTS = [
  ~/.ai-company/
  ~/.claude/agents/
  ~/.claude/skills/
  ~/.claude/settings.json
  ~/.codex/agents/
]

拒絕條件：
1. realpath 超出 ALLOWED_ROOTS
2. 檔名含 .env, secret, token, key, id_rsa, .pem
3. symlink 指向允許目錄外
```

### 資料遮罩（secretMask.ts）

回傳前移除：`api_key`, `token`, `secret`, `password`, `private_key`  
Regex 遮罩：`sk-*`, `Bearer `, JWT header, `ghp_`

### 任務核准流程

```
readonly/analysis  →  直接執行（無需核准）
modify             →  DRAFT → PENDING_APPROVAL → CEO 核准 → QUEUED → RUNNING
```

### CLI 執行白名單

```typescript
ALLOWED_COMMANDS = [
  "claude --version",
  "claude --help",
  "codex --version",
  "codex --help",
]
// spawn(cmd, args, { shell: false })  — 永不使用 shell: true
```

---

## 資料流

```
Markdown/TOML 檔案
  → pathGuard() 安全檢查
  → gray-matter / @iarna/toml 解析
  → Zod schema 驗證
  → Adapter 函式
  → Server Component 或 API Route
  → 前端（secretMask 已清除敏感欄位）
```

---

## SQLite 任務佇列

位置：`~/.ai-company/tasks.db`（WAL 模式）

```sql
tasks(id, title, description, project_id, department,
      mode, status, approval_required, approved_by, approved_at,
      created_at, updated_at, started_at, completed_at)

execution_logs(id, task_id, cli, command, exit_code, output, created_at)
```
