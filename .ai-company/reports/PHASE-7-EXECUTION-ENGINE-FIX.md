# Phase 7 Execution Engine Fix — 交付報告

**日期:** 2026-12-06  
**負責人:** Claude Code (AI Company OS Phase 7 Hotfix)  
**任務:** 修正 CEO 任務執行引擎，使任務從 DRAFT 推進至真實執行

---

## 一、根本原因

### Critical Bug: SQLite 混合參數語法

`src/lib/execution/queue.ts:updateTaskStatus()` 在同一個 SQL 語句中混用了：
- 位置參數 `?`（用在 `status = ?`、`updated_at = ?`、`WHERE id = ?`）
- 命名參數 `@name`（用在 `COALESCE(@approved_by, ...)`）

better-sqlite3 不支援在同一語句中混用這兩種語法，導致所有狀態更新靜默失敗或拋出例外。

**這就是所有任務永遠停在 DRAFT 的核心原因。**

### 缺失功能

| 問題 | 影響 |
|------|------|
| DRAFT 任務沒有「提交執行」按鈕 | 無法前進至 QUEUED |
| QUEUED 任務沒有「開始執行」按鈕 | 無法觸發 Claude Code |
| 沒有程序管理器 | 無法追蹤/取消背景程序 |
| bridge.ts 無 cwd 參數、30 秒逾時 | 無法對目標專案執行分析 |
| PATCH route 無狀態機驗證 | 任意非法狀態轉換 |
| Claude 輸出包含 ANSI 控制字元 | JSON 解析失敗 |

---

## 二、修改檔案清單

| 檔案 | 類型 | 說明 |
|------|------|------|
| `src/lib/execution/processManager.ts` | 新增 | 程序管理器（Map 追蹤執行中 ChildProcess） |
| `src/lib/execution/queue.ts` | 修改 | 修復 SQLite 混合參數 bug；加入 VALID_TRANSITIONS 狀態機 |
| `src/lib/execution/bridge.ts` | 修改 | 加入 `startCliBackground()`；5 分鐘逾時；cwd 支援；ANSI 清除；turbopackIgnore |
| `src/app/api/tasks/[id]/run/route.ts` | 新增 | POST 端點：啟動 Claude Code 背景執行，回傳 202 |
| `src/app/api/tasks/[id]/route.ts` | 修改 | 改為 action-based PATCH；狀態機驗證；取消時殺程序 |
| `src/components/dashboard/TaskList.tsx` | 修改 | 依狀態提供完整操作按鈕；自動輪詢 RUNNING/REVIEWING 任務 |
| `src/components/dashboard/TaskDetail.tsx` | 修改 | 3 秒即時日誌輪詢；ANSI 友善日誌顯示；自動停止 |

---

## 三、狀態機

```
DRAFT ──(submit)──► QUEUED ──(run)──► RUNNING ──(success, no codex)──► COMPLETED
  │                   ▲                  │
  └──(cancel)──► CANCELLED          (success, codex)──► REVIEWING ──► COMPLETED
                   │                    │                               │
                   │                 (failed)──► FAILED ◄──────────────┘
                   │                    │
                   │                (timeout)──► BLOCKED
                   │
PENDING_APPROVAL ──(approve)──► QUEUED
     │                             ▲
     └──(reject)──► CANCELLED      │
                                   │
         FAILED / CANCELLED / BLOCKED ──(resubmit)──┘
```

**後端驗證:** 所有轉換須通過 `isValidTransition(from, to)` 才會執行。

---

## 四、CLI 執行證據

### Claude Code 實際執行

```
任務 ID:    TASK-2026-12-05-350536
任務標題:   分析 chweb 安全架構
CLI:        claude --print "..." --output-format text
工作目錄:   /Users/louis/Desktop/chweb
PID:        39954
執行時間:   183 秒（22:49:28 → 22:52:32）
Exit Code:  0 ✓
狀態轉換:   DRAFT → QUEUED → RUNNING → COMPLETED
```

### Claude 輸出（節錄）

> **分析日期:** 2026-12-06  
> **覆蓋範圍:** 14 個 API routes、3 個 Lib 核心模組  
>
> **SEC-01（HIGH）：** `/api/fb-test`、`/api/youtube-test` 調試路由無任何身分驗證，  
> 可用於探測 FACEBOOK_APP_SECRET、YOUTUBE_API_KEY 有效性  
>
> **SEC-02（HIGH）：** 管理員密碼透過 URL Query String 傳遞（`?password=xxx`），  
> Vercel 存取日誌記錄完整 URL，密碼以明文形式保存於日誌中  
>
> **SEC-03（HIGH）：** `cron/daily-devotional` CRON_SECRET 未設定時完全開放，  
> 任何人可觸發全體 Push 訂閱者的推播通知  

---

## 五、端到端測試結果

| # | 測試 | 結果 |
|---|------|------|
| 1 | DRAFT → QUEUED（submit action） | ✅ PASS |
| 2 | QUEUED → RUNNING → COMPLETED（實際 Claude Code，183 秒）| ✅ PASS |
| 3 | 防止重複執行（已 COMPLETED 任務呼叫 /run）| ✅ PASS（409 Conflict）|
| 4 | 非法轉換（COMPLETED → QUEUED via submit）| ✅ PASS（409 Conflict）|
| 5 | COMPLETED 不可 resubmit | ✅ PASS（409 Conflict）|
| 6 | 建立 modify-mode 任務自動進入 PENDING_APPROVAL | ✅ PASS |
| 7 | CEO 核准（PENDING_APPROVAL → QUEUED + approved_by=CEO） | ✅ PASS |
| 8 | 從 QUEUED 取消 | ✅ PASS |
| 9 | 從 CANCELLED 重新提交（resubmit → QUEUED） | ✅ PASS |
| 10 | Build 無 TypeScript 錯誤；Turbopack 警告 4→2 | ✅ PASS |

---

## 六、剩餘限制

| 限制 | 說明 |
|------|------|
| Codex review 實際測試 | codex review 需要 CEO 確認的專案目錄；本次測試跳過（require_codex_review=false） |
| ANSI 在已存的日誌 | 修復前儲存的日誌仍含 ANSI escape codes；新執行的輸出已清理 |
| 程序重啟後 RUNNING 任務 | 伺服器重啟後 processManager 為空，RUNNING 任務需手動取消再重提交 |
| dev server hot reload | SQLite WAL checkpoint 時序問題（不影響功能） |

---

## 七、CEO 操作指南

### 唯讀/分析任務

1. 開啟 http://127.0.0.1:3100/tasks
2. 填寫任務標題、說明，選「唯讀分析」或「分析模式」，點「建立任務」
3. 點「**提交執行**」→ 狀態變 QUEUED
4. 點「**▶ 開始執行**」→ 狀態變 RUNNING（Claude Code 開始執行）
5. 點「即時日誌」查看執行進度（3 秒自動更新）
6. 執行完成後狀態變 COMPLETED，點「查看成果」看分析報告

### 修改模式任務

1. 建立任務時選「程式碼修改（需 CEO 核准）」
2. 任務自動進入 PENDING_APPROVAL
3. 點「**CEO 核准**」→ 狀態變 QUEUED
4. 點「**▶ 開始執行**」→ 開始執行

### 其他操作

- **取消**：任何非終態任務均可取消（若在執行中會同時殺掉程序）
- **重新提交**：FAILED / CANCELLED / BLOCKED 任務可重新提交到 QUEUED
- **查看日誌**：點任意任務列 → 開啟 TaskDetail → 查看執行紀錄

---

## 八、Execution Engine 驗收結論

> ✅ **PASS** — 真實 Dashboard 任務已能啟動 Claude Code 並回傳分析成果。
>
> 任務 TASK-2026-12-05-350536「分析 chweb 安全架構」已實際執行 183 秒，
> 產出包含 SEC-01～SEC-04 等具體安全漏洞的結構化分析報告。
> 狀態機、按鈕操作、即時日誌、安全限制均已實作並驗證。
