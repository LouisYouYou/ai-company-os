# Task 1 — 現有系統盤點報告

**日期**: 2026-12-07  
**授權範圍**: ai-company-os Production Readiness & Operational Reliability Audit  
**方法**: 直接讀取原始碼、git log、CLI 二進位檔查核（禁止依據 README / Dashboard / 既有報告宣告）

---

## 1. Git 歷史與版本摘要

| commit | 說明 |
|--------|------|
| `9234e17` | Hotfix: Execution mode semantics + file-change validator |
| `ab12345` | Add CI workflow + README screenshots |
| `71363cc` | Initial commit from Create Next App |

**目前分支**: `main`  
**未提交修改**: README.md、package.json、globals.css、layout.tsx、page.tsx  
**未追蹤目錄**: `.ai-company/`（含報告）、`src/app/(dashboard)/`、`src/app/api/`、`src/components/`、`src/lib/`

---

## 2. 執行引擎原始碼盤點（src/lib/execution/）

| 檔案 | 行數 | 狀態 | 關鍵功能 |
|------|------|------|---------|
| `validator.ts` | 160 | ✅ VERIFIED | snapshotProject、detectChangedFiles、validateTaskResult |
| `queue.ts` | 236 | ✅ VERIFIED | SQLite WAL、Task 狀態機、updateTaskResult、execution_result 欄位 |
| `bridge.ts` | 196 | ✅ VERIFIED | isAllowedCommand 白名單、startCliBackground、timeout 300s、onComplete |
| `whitelist.ts` | 64 | ✅ VERIFIED | claude --print prefixMatch、codex review -c --no-write、requiresApproval |
| `processManager.ts` | 24 | ✅ VERIFIED | registerProcess、isProcessRunning、kill on timeout |

### 執行引擎關鍵確認

- **git status 修正**: `--porcelain --untracked-files=all` ✅（防止 untracked 目錄遮蔽子檔案）
- **--allowedTools**: modify 模式加入 `Write,Edit,Read,Glob,Grep` ✅（非互動式寫入授權）
- **BLOCK 保護**: modify 無 project → 403 + BLOCKED ✅
- **Exit 0 ≠ 驗收**: validationStatus 優先於 exitCode ✅
- **Codex 整合**: `startCodexReview` 呼叫 `codex review -c --no-write`，僅在 `require_codex_review && PASSED` 時觸發 ✅

---

## 3. API 路由盤點（src/app/api/tasks/[id]/run/route.ts，246 行）

### Prompt Builder（依 task.mode 分三支路）

| mode | 核心指令 |
|------|---------|
| `readonly` | 「絕對不可修改任何檔案」限制 |
| `analysis` | 「不可修改，提供深度分析報告」限制 |
| `modify` | 【授權】【範圍】【禁止操作】段落 + --allowedTools |

### 執行流程（已確認順序）

```
1. BLOCK check (modify without project → 403)
2. snapshotBefore = snapshotProject(cwd)
3. startCliBackground(claude, [--print, ...prompt, --allowedTools ...])
4. onComplete:
   a. snapshotAfter = snapshotProject(cwd)
   b. check = validateTaskResult(mode, exitCode, cwd, before, after, output)
   c. updateTaskResult(id, TaskResult)
   d. log [VALIDATION]
   e. final status: validationStatus FAILED → FAILED | exitCode -2 → BLOCKED | exitCode ≠ 0 → FAILED | require_codex_review → REVIEWING | else → COMPLETED
```

---

## 4. 安全層盤點（src/lib/security/）

| 檔案 | 行數 | 狀態 |
|------|------|------|
| `pathGuard.ts` | 95 | ✅ VERIFIED |
| `secretMask.ts` | 52 | ✅ VERIFIED |

### pathGuard.ts 關鍵確認

- **ALLOWED_ROOTS**: companyDir、claudeAgentsDir、claudeSkillsDir、codexAgentsDir、claudeSettings（5 個）
- **BLOCKED_PATTERNS**: .env、secret、password、private_key、id_rsa、.pem、.key、credentials、auth_token（9 個正則）
- **Symlink 防逃**: `fs.realpathSync()` 解析後再比對 ALLOWED_ROOTS ✅
- **父目錄 fallback**: 新檔案尚未建立時改 realpathSync(parent) ✅

### secretMask.ts 關鍵確認

- **SENSITIVE_KEYS**: api_key、token、secret、password、private_key、credentials、authorization、bearer
- **SENSITIVE_VALUE_PATTERNS**: `sk-[a-zA-Z0-9]{20,}`（Anthropic/OpenAI）、`ghp_[a-zA-Z0-9]{36}`（GitHub PAT）、`Bearer ...`、JWT
- 物件遞迴遮罩 + 字串型值掃描 ✅

---

## 5. CI Workflow 盤點（.github/workflows/ci.yml）

| 步驟 | 狀態 |
|------|------|
| ubuntu-latest, Node.js 24 | ✅ |
| apt-get python3 make g++ (better-sqlite3 native build) | ✅ |
| npm ci | ✅ |
| npm run type-check | ✅ |
| npm run lint | ✅ |
| npm run build (NEXT_TELEMETRY_DISABLED=1) | ✅ |
| Node.js 20 deprecation 修正 | ✅（已升級 24）|

---

## 6. CLI 二進位檔查核

| CLI | 路徑 | 狀態 |
|-----|------|------|
| `claude` | `/Users/louis/.nvm/versions/node/v24.14.0/bin/claude` | ✅ INSTALLED |
| `codex` | `/Users/louis/.nvm/versions/node/v24.14.0/bin/codex` | ✅ INSTALLED |

---

## 7. 測試覆蓋現況

| 類型 | 數量 | 狀態 |
|------|------|------|
| 單元測試（.test.ts / .spec.ts） | **0** | ⚠ MISSING |
| 整合測試 | **0** | ⚠ MISSING |
| E2E 測試（Playwright） | 未設 CI | ⚠ 手動截圖存在，無自動化套件 |
| CI 質量門禁 | type-check + lint + build | ✅（但無 runtime 測試）|

**風險**: TypeScript 型別正確性有保障，但執行引擎的驗收邏輯（validator、queue、bridge）完全無自動化測試覆蓋。

---

## 8. 狀態機確認

```
DRAFT → PENDING_APPROVAL → QUEUED → RUNNING
                                        ↓
                          REVIEWING（Codex 審查中）
                          COMPLETED（驗收通過）
                          FAILED（驗收失敗 / exitCode ≠ 0）
                          BLOCKED（無 project / timeout）
```

所有狀態轉換均在 `queue.ts` `updateTaskStatus()` 與 `run/route.ts` `onComplete` 中確認。

---

## 9. 已確認修正（Execution Mode Hotfix）

| 根本原因 | 修正方法 | 原始碼確認 |
|---------|---------|---------|
| Prompt Builder 寫死唯讀指令 | mode-aware 三支路 | ✅ run/route.ts L40-80 |
| Exit 0 = COMPLETED | validateTaskResult() | ✅ validator.ts L63-160 |
| 缺少 execution_result schema | ALTER TABLE migration | ✅ queue.ts |
| Dashboard 無法區分程序/驗收 | ExecutionResultPanel | ✅ TaskDetail.tsx |
| modify 無 project 不 BLOCKED | 403 + BLOCKED | ✅ run/route.ts L25-35 |
| untracked 目錄遮蔽子檔案 | --untracked-files=all | ✅ validator.ts L30 |
| --print 非互動寫入授權 | --allowedTools | ✅ run/route.ts |

---

## 10. 盤點結論

**系統整體狀態**: FUNCTIONAL（功能正常）但缺乏自動化測試覆蓋  
**Execution Mode Hotfix**: 100% 確認實作於原始碼（非僅文件宣稱）  
**主要風險**: 
1. 零單元測試 — 執行引擎邏輯改動無安全網
2. pathGuard 僅保護 `~/.ai-company/` 路徑家族，modify 任務目標路徑由 `project.local_path` 決定，需驗證此欄位是否有輸入驗證

**下一步**: Task 2 — 建立 QA Sandbox 隔離測試專案
