# SECURITY.md — AI Company OS Dashboard

## 安全邊界（10 條）

1. Dashboard 僅監聽 `127.0.0.1:3100`，不公開至 Internet
2. 所有檔案存取必須通過 `pathGuard()`，僅允許 `ALLOWED_ROOTS` 內路徑
3. symlink 若指向允許目錄外，拒絕存取（防 symlink escape）
4. API Key、Token、Secret 欄位在回傳前遮罩（`secretMask()`）
5. Settings 頁面不顯示任何憑證或金鑰值
6. CLI 執行僅允許白名單指令，使用 `spawn(shell: false)`
7. 程式碼修改任務需 CEO 明確核准（PENDING_APPROVAL 狀態）
8. 不自動 commit / push / deploy
9. 不自動發送客戶 Email 或正式報價
10. 每次核准僅適用當次操作，不視為永久授權

---

## 路徑防護（ALLOWED_ROOTS）

```
~/.ai-company/
~/.claude/agents/
~/.claude/skills/
~/.claude/settings.json
~/.codex/agents/
```

以上路徑外的任何存取 → HTTP 403 拒絕

### 額外過濾規則

| 規則 | 說明 |
|---|---|
| 檔名過濾 | `.env*`, `*secret*`, `*token*`, `*key*`, `id_rsa`, `*.pem` → 拒絕 |
| Symlink 檢查 | `fs.realpathSync()` 解析後比對 ALLOWED_ROOTS |
| 路徑穿越 | `..` 展開後超出允許目錄 → 拒絕 |

---

## 資料遮罩（secretMask）

**欄位層級移除：** `api_key`, `token`, `secret`, `password`, `private_key`

**Regex 遮罩：**
- `sk-` 開頭字串
- `Bearer ` 後的 token
- JWT（`eyJ` 開頭）
- `ghp_` 開頭（GitHub PAT）

---

## CLI 執行白名單

```typescript
// 僅允許以下指令
["claude", "--version"]
["claude", "--help"]
["codex", "--version"]
["codex", "--help"]

// 執行方式：spawn(cliPath, args, { shell: false })
// 絕不使用 shell: true 或字串拼接
```

---

## 任務核准模型

| 模式 | 核准需求 | 說明 |
|---|---|---|
| `readonly` | 不需要 | 唯讀分析，不修改任何檔案 |
| `analysis` | 不需要 | 深度分析，可產出報告 |
| `modify` | **需 CEO 核准** | 修改程式碼、建立 commit |

---

## 資安事件回應

若發現安全問題，記錄至：
```
~/.ai-company/reports/debug-log.md
```

嚴重問題立即停止 Dashboard 並回報 CEO。
