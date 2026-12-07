import { Suspense } from "react";
import { Header } from "@/components/layout/Header";
import { PATHS } from "@/lib/config";
import { getCompanyInfo } from "@/lib/adapters/company";
import { getAgentStats } from "@/lib/adapters/agents";
import { getSkillStats } from "@/lib/adapters/skills";
import { OllamaStatusPanel } from "@/components/dashboard/OllamaStatusPanel";
import { ShieldCheck, Server, Folder, Terminal, Cpu } from "lucide-react";

const CLI_VERSIONS = [
  { name: "Node.js", version: "v24.14.0", path: "node" },
  { name: "npm", version: "11.9.0", path: "npm" },
  { name: "Claude Code", version: "2.1.181", path: "claude" },
  { name: "Codex CLI", version: "0.169.0", path: "codex" },
];

const SECURITY_RULES = [
  "Dashboard 僅監聽 127.0.0.1:3100，不公開至 Internet",
  "所有檔案存取必須通過 pathGuard()，僅允許 ALLOWED_ROOTS 內路徑",
  "symlink 若指向允許目錄外，拒絕存取",
  "API Key、Token、Secret 欄位在回傳前遮罩",
  "Settings 頁面不顯示任何憑證或金鑰值",
  "CLI 執行僅允許白名單指令，使用 spawn(shell: false)",
  "程式碼修改任務需 CEO 明確核准",
  "不自動 commit/push/deploy",
  "不自動發送客戶 Email 或正式報價",
  "每次核准僅適用當次操作，不視為永久授權",
];

export default function SettingsPage() {
  const company = getCompanyInfo();
  const agentStats = getAgentStats();
  const skillStats = getSkillStats();

  const allowedRoots = [
    PATHS.companyDir,
    PATHS.claudeAgentsDir,
    PATHS.claudeSkillsDir,
    PATHS.claudeSettings,
    PATHS.codexAgentsDir,
  ];

  return (
    <div className="flex flex-col h-full">
      <Header
        title="系統設定"
        description="路徑設定 · CLI 版本 · 安全規則"
      />
      <div className="flex-1 overflow-y-auto p-6 space-y-6">

        {/* Company info */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <Server className="size-3.5" />
            公司基本設定
          </h2>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 divide-y divide-zinc-100 dark:divide-zinc-800">
            {[
              { key: "公司名稱", value: company?.name || "Louis AI Company" },
              { key: "版本 / Phase", value: "Phase 7" },
              { key: "Dashboard Port", value: "127.0.0.1:3100" },
              { key: "Dashboard 版本", value: "Phase 7 — Next.js 15 / React 19" },
              { key: "主題", value: "跟隨系統（深色 / 淺色）" },
              { key: "介面語言", value: "繁體中文（zh-TW）" },
            ].map((row) => (
              <div key={row.key} className="flex items-center px-4 py-2.5 gap-4">
                <span className="text-xs text-zinc-400 w-36 shrink-0">{row.key}</span>
                <span className="text-xs text-zinc-700 dark:text-zinc-300">{row.value}</span>
              </div>
            ))}
          </div>
        </section>

        {/* System paths */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <Folder className="size-3.5" />
            允許的資料目錄（ALLOWED_ROOTS）
          </h2>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 divide-y divide-zinc-100 dark:divide-zinc-800">
            {[
              { label: "公司資料目錄", path: PATHS.companyDir },
              { label: "Claude Agents", path: PATHS.claudeAgentsDir },
              { label: "Claude Skills", path: PATHS.claudeSkillsDir },
              { label: "Claude Settings", path: PATHS.claudeSettings },
              { label: "Codex Agents", path: PATHS.codexAgentsDir },
            ].map((row) => (
              <div key={row.path} className="flex items-center px-4 py-2.5 gap-4">
                <span className="text-xs text-zinc-400 w-36 shrink-0">{row.label}</span>
                <code className="text-xs font-mono text-zinc-600 dark:text-zinc-400 break-all">{row.path}</code>
              </div>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-zinc-400">
            以上路徑外的任何檔案存取將被 pathGuard() 拒絕並回傳 403。
          </p>
        </section>

        {/* CLI versions */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <Terminal className="size-3.5" />
            CLI 版本（啟動時快照）
          </h2>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 dark:border-zinc-800">
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">工具</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">版本</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">指令</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50 dark:divide-zinc-900">
                {CLI_VERSIONS.map((cli) => (
                  <tr key={cli.name} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                    <td className="px-4 py-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">{cli.name}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-blue-600 dark:text-blue-400">{cli.version}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-zinc-500">{cli.path}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Ollama local AI status */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <Cpu className="size-3.5" />
            Ollama 本地 AI 狀態
          </h2>
          <Suspense fallback={
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 text-xs text-zinc-400 text-center">
              載入中...
            </div>
          }>
            <OllamaStatusPanel />
          </Suspense>
        </section>

        {/* Runtime stats */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">執行時期統計</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: "Claude Agents", value: `${agentStats.total} 個` },
              { label: "Codex Agents", value: `${agentStats.codexCount} 個` },
              { label: "公司 Skills", value: `${skillStats.total} 個` },
              { label: "允許根目錄", value: `${allowedRoots.length} 個` },
            ].map((s) => (
              <div key={s.label} className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3">
                <p className="text-xs text-zinc-400">{s.label}</p>
                <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100 mt-0.5">{s.value}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Security rules */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <ShieldCheck className="size-3.5" />
            安全規則（10 條）
          </h2>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 divide-y divide-zinc-100 dark:divide-zinc-800">
            {SECURITY_RULES.map((rule, i) => (
              <div key={i} className="flex items-start gap-3 px-4 py-2.5">
                <span className="text-xs font-mono text-zinc-300 dark:text-zinc-700 shrink-0 mt-0.5">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="text-xs text-zinc-600 dark:text-zinc-400">{rule}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Environment notice */}
        <div className="rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3">
          <p className="text-xs text-zinc-500">
            <strong>安全提示：</strong>本頁面不顯示任何 API Key、Token、Secret 或密碼。
            如需查看環境變數，請直接檢視 <code className="font-mono">.env.local</code>（此檔案僅含路徑，無憑證）。
          </p>
        </div>
      </div>
    </div>
  );
}
