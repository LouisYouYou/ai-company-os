# EXECUTION-MODE-HOTFIX 修復報告

**日期**: 2026-12-07  
**任務**: 修正執行模式語意與成果驗收不一致問題  
**觸發案例**: TASK-2026-12-06-126297（CEO 核准 modify 模式，要求修正安全問題，結果只產出唯讀分析報告，Dashboard 仍標記 COMPLETED）

---

## 一、根本原因分析

| # | 問題 | 位置 | 嚴重性 |
|---|---|---|---|
| 1 | Prompt Builder 無論 `task.mode` 為何，都寫死「唯讀分析，不修改任何檔案」 | `run/route.ts` L44+54 | 🔴 CRITICAL |
| 2 | `onComplete` 只判斷 Exit Code 0 → 直接標記 COMPLETED，沒有任何驗收邏輯 | `run/route.ts` L76-82 | 🔴 CRITICAL |
| 3 | `Task` schema 缺少 `execution_result` 欄位，無法儲存驗收結果 | `queue.ts` | 🟡 HIGH |
| 4 | Dashboard 無法區分「程序完成」vs「任務驗收完成」 | `TaskDetail.tsx` | 🟡 HIGH |
| 5 | modify 模式沒有指定專案時不觸發 BLOCKED | `run/route.ts` | 🟡 HIGH |
| 6 | `git status --porcelain` 把整個 untracked 目錄視為單一條目，無法偵測目錄內新增的子檔案 | `validator.ts` | 🟡 HIGH |
| 7 | modify 模式在 `--print` 非互動模式下遇到寫檔需要互動授權，導致 Claude 只輸出文字而不實際寫入 | `run/route.ts` | 🟡 HIGH |

---

## 二、修正內容

### 2.1 新增 `src/lib/execution/validator.ts`（全新）

- `snapshotProject(cwd)` — 執行前/後各呼叫一次，透過 `git status --porcelain --untracked-files=all` 建立檔案狀態快照
- `detectChangedFiles(before, after)` — 比對快照，只回報本次任務新增/異動的檔案（排除既有未提交修改）
- `validateTaskResult()` — 依 mode 決定驗收邏輯：
  - `readonly/analysis`：有檔案變更 → 驗收失敗（安全違規）
  - `modify`：無檔案變更 → 驗收失敗（Exit 0 ≠ 任務完成）
  - `modify`：有檔案變更 → 驗收通過
- 定義 `TaskResult` 介面（executionStatus、validationStatus、changedFiles、blockedReasons 等）

### 2.2 `src/lib/execution/queue.ts`

- `Task` 介面加入 `execution_result?: string`（JSON 序列化的 `TaskResult`）
- `initSchema()` 加入 `ALTER TABLE tasks ADD COLUMN execution_result TEXT`（try/catch 安全 migration）
- 新增 `updateTaskResult(id, result)` 函式
- Re-export `TaskResult` 型別

### 2.3 `src/app/api/tasks/[id]/run/route.ts`（主要修正）

**Prompt Builder 修正**（依 `task.mode` 分三支路）：

| mode | 指令差異 |
|------|---------|
| `readonly` | 加入「絕對不可修改任何檔案」限制 |
| `analysis` | 加入「不可修改，提供深度分析報告」限制 |
| `modify` | 加入【授權】【範圍】【禁止操作】段落，要求回報修改檔案清單 |

**BLOCK 保護**：modify 模式若未綁定有效本地專案，直接回 403 並把任務標記 BLOCKED。

**`--allowedTools` 預授權**：modify 模式加入 `--allowedTools Write,Edit,Read,Glob,Grep`，讓 Claude Code 在 `--print` 非互動模式下能直接寫入檔案，不需互動式授權確認。這不同於 `--dangerously-skip-permissions`——僅選擇性解鎖檔案 I/O 工具，不影響其他安全限制。

**執行流程修正**：
```
1. 建立 pre-snapshot（snapshotBefore）
2. 啟動 Claude Code CLI（非阻塞）
3. onComplete 回調：
   a. 建立 post-snapshot（snapshotAfter）
   b. validateTaskResult() → check
   c. 組裝 TaskResult，呼叫 updateTaskResult()
   d. 寫入 [VALIDATION] 執行日誌
   e. 依 validationStatus 決定最終狀態（非僅依 exit code）
```

**最終狀態決定邏輯**：
- `validationStatus === "FAILED"` → `FAILED`
- `exitCode === -2` (timeout) → `BLOCKED`
- `exitCode !== 0` → `FAILED`
- `require_codex_review && PASSED` → `REVIEWING`（進入 Codex 審查）
- 否則 → `COMPLETED`

### 2.4 `src/lib/execution/whitelist.ts`

更新 `--print` 條目的描述，加入說明：modify 模式的核准機制在任務層級（`approval_required` flag + CEO sign-off），不在此白名單層級。

### 2.5 `src/components/dashboard/TaskDetail.tsx`

新增 `ExecutionResultPanel` 子元件，在任務進入終止狀態後顯示：

- **模式**：請求模式 → 實際模式（不同時高亮）
- **程序結果**：exit code + executionStatus
- **驗收狀態**：PASSED（綠）/ FAILED（紅）/ SKIPPED（灰）+ 明確標示「程序完成 ≠ 任務驗收完成」
- **變更檔案清單**：modify 成功時顯示（藍色 font-mono）
- **驗收失敗原因**：FAILED 時逐條列出
- **Codex 審查狀態**：PENDING / PASSED / FAILED

---

## 三、端對端驗收場景

### 場景 A：readonly 任務成功
1. 建立 readonly 任務，submit → QUEUED → 執行
2. Claude 只讀取分析，無任何檔案變更
3. **預期結果**：COMPLETED，validationStatus = PASSED，changedFiles = []

### 場景 B：modify 任務成功（實際修改檔案）
1. 建立 modify 任務 + 綁定有效專案，CEO 核准 → QUEUED → 執行
2. Claude 實際修改目標檔案
3. **預期結果**：COMPLETED，validationStatus = PASSED，changedFiles = ["修改過的檔案"]

### 場景 C：modify 任務只產出報告（本次修正的核心場景）
1. 建立 modify 任務，執行
2. Claude 只產出分析報告，未修改任何檔案
3. **預期結果**：FAILED，validationStatus = FAILED，blockedReasons = ["modify 模式任務未產生任何檔案變更"]
   - Dashboard 顯示「程序完成，但任務驗收失敗」

### 場景 D：modify 任務無 project，嘗試執行
1. 建立 modify 任務（不指定 project_id），CEO 核准 → QUEUED
2. 嘗試 POST /api/tasks/[id]/run
3. **預期結果**：回 403，任務標記 BLOCKED，執行日誌顯示「⛔ modify 模式必須綁定有效的本地專案」

---

## 四、TypeScript 與 Build 驗證

```
npx tsc --noEmit → 0 errors
npm run build    → ✓ Compiled successfully（2 pre-existing warnings in clients.ts，與本次修改無關）
```

---

## 五、安全約束確認

- ✅ 未使用 `--dangerously-skip-permissions`
- ✅ 未修改 chweb 業務程式碼
- ✅ modify 模式禁止 git commit/push、部署、目錄外寫入
- ✅ readonly/analysis 模式有安全稽核（檔案異動 → 驗收失敗）
- ✅ 未進行 commit 或 push

---

## 六、修改檔案清單

| 檔案 | 類型 |
|------|------|
| `src/lib/execution/validator.ts` | 新增；場景 B 測試後補修：`git status --porcelain` → `--untracked-files=all` |
| `src/lib/execution/queue.ts` | 修改（schema + types + updateTaskResult） |
| `src/app/api/tasks/[id]/run/route.ts` | 修改（全面重寫 prompt builder + 驗收邏輯）；場景 B 測試後補修：modify 模式加入 `--allowedTools` |
| `src/lib/execution/whitelist.ts` | 修改（更新描述） |
| `src/components/dashboard/TaskDetail.tsx` | 修改（加入 ExecutionResultPanel） |
| `.ai-company/reports/EXECUTION-MODE-HOTFIX.md` | 新增（本報告） |
