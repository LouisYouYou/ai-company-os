import { Header } from "@/components/layout/Header";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { ShieldCheck, AlertTriangle, XCircle } from "lucide-react";

const QUALITY_GATES = [
  {
    id: 1,
    name: "Gate 1 — 靜態分析",
    tools: ["TypeScript strict", "ESLint"],
    command: "npm run type-check && npm run lint",
    pass_condition: "零錯誤（警告視專案規定）",
    status: "定義",
  },
  {
    id: 2,
    name: "Gate 2 — Claude Code 審查",
    tools: ["Code Reviewer Agent"],
    command: "/company-review",
    pass_condition: "無 BLOCKER 等級問題",
    status: "定義",
  },
  {
    id: 3,
    name: "Gate 3 — Codex CLI 獨立審查",
    tools: ["Codex CLI 0.169.0"],
    command: "~/.ai-company/scripts/codex-review.sh",
    pass_condition: "exit code 0（無 BLOCKER）",
    status: "定義",
  },
  {
    id: 4,
    name: "Gate 4 — CEO 核准",
    tools: ["人工確認"],
    command: "（人工）",
    pass_condition: "功能、品質、安全、無回歸問題",
    status: "定義",
  },
];

const SEVERITY_LEVELS = [
  { label: "BLOCKER", color: "bg-red-500", desc: "安全漏洞、資料損毀風險、功能破壞" },
  { label: "HIGH", color: "bg-orange-500", desc: "效能問題、API 合約破壞、缺少 error handling" },
  { label: "MEDIUM", color: "bg-yellow-500", desc: "可讀性、可維護性、測試覆蓋率" },
  { label: "LOW", color: "bg-blue-400", desc: "命名、文件、次要改進建議" },
];

const ACTIVE_SECURITY = [
  { id: "SEC-01", project: "chweb", priority: "P0", status: "活躍", desc: "安全問題待處理" },
  { id: "NEW-01", project: "chweb", priority: "P1", status: "活躍", desc: "安全問題待處理" },
  { id: "NEW-02", project: "chweb", priority: "P1", status: "活躍", desc: "安全問題待處理" },
  { id: "NEW-03", project: "chweb", priority: "P1", status: "活躍", desc: "安全問題待處理" },
  { id: "SEC-03~06", project: "chweb", priority: "P2", status: "活躍", desc: "多個 P2 安全問題" },
  { id: "NEW-04~07", project: "chweb", priority: "P2", status: "活躍", desc: "多個 P2 新問題" },
];

export default function QualityPage() {
  const p0Count = ACTIVE_SECURITY.filter((s) => s.priority === "P0").length;
  const p1Count = ACTIVE_SECURITY.filter((s) => s.priority === "P1").length;
  const p2Count = ACTIVE_SECURITY.filter((s) => s.priority === "P2").length;

  return (
    <div className="flex flex-col h-full">
      <Header
        title="品質 & 安全"
        description="QUALITY-GATE · Codex 審查 · 安全問題追蹤"
      />
      <div className="flex-1 overflow-y-auto p-6 space-y-6">

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <MetricCard label="品質門禁" value="4 Gate" icon={ShieldCheck} variant="success" />
          <MetricCard label="P0 安全問題" value={p0Count} icon={XCircle} variant="danger"
            sub="需立即處理" />
          <MetricCard label="P1 安全問題" value={p1Count} icon={AlertTriangle} variant="warning"
            sub="高優先級" />
          <MetricCard label="P2 安全問題" value={p2Count} icon={AlertTriangle}
            sub="中優先級" />
        </div>

        {/* Phase acceptance history */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">Phase 驗收歷史</h2>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 dark:border-zinc-800">
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">Phase</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">內容</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">日期</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">結果</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50 dark:divide-zinc-900">
                {[
                  { phase: "Phase 6", desc: "商業營運系統（服務目錄、報價、模板）", date: "2026-12-04", result: "PASS" },
                  { phase: "Phase 7", desc: "Web Dashboard（本系統）", date: "進行中", result: "進行中" },
                ].map((p) => (
                  <tr key={p.phase} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                    <td className="px-4 py-2.5 text-xs font-mono font-medium text-zinc-800 dark:text-zinc-200">{p.phase}</td>
                    <td className="px-4 py-2.5 text-xs text-zinc-500">{p.desc}</td>
                    <td className="px-4 py-2.5 text-xs text-zinc-500">{p.date}</td>
                    <td className="px-4 py-2.5">
                      <StatusBadge status={p.result === "PASS" ? "COMPLETED" : p.result} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Quality gates */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">品質門禁詳細</h2>
          <div className="space-y-3">
            {QUALITY_GATES.map((gate) => (
              <div key={gate.id} className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div>
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{gate.name}</p>
                    <p className="text-xs text-zinc-500 mt-0.5">通過條件：{gate.pass_condition}</p>
                  </div>
                  <StatusBadge status="DRAFT" />
                </div>
                <div className="flex items-center gap-4">
                  <div>
                    <p className="text-xs text-zinc-400 mb-1">工具</p>
                    <div className="flex gap-1">
                      {gate.tools.map((t) => (
                        <span key={t} className="text-xs bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 px-2 py-0.5 rounded">{t}</span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400 mb-1">指令</p>
                    <code className="text-xs font-mono text-zinc-600 dark:text-zinc-400">{gate.command}</code>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Severity levels */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">Codex 嚴重度定義</h2>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 divide-y divide-zinc-100 dark:divide-zinc-800">
            {SEVERITY_LEVELS.map((s) => (
              <div key={s.label} className="flex items-center gap-3 px-4 py-3">
                <div className={`size-2.5 rounded-sm ${s.color} shrink-0`} />
                <span className="text-xs font-mono font-semibold text-zinc-700 dark:text-zinc-300 w-20 shrink-0">{s.label}</span>
                <span className="text-xs text-zinc-500">{s.desc}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Active security issues */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">
            活躍安全問題（chweb）
          </h2>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 dark:border-zinc-800">
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">ID</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">專案</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">優先級</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">狀態</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50 dark:divide-zinc-900">
                {ACTIVE_SECURITY.map((issue) => (
                  <tr key={issue.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                    <td className="px-4 py-2.5 font-mono text-xs text-zinc-700 dark:text-zinc-300">{issue.id}</td>
                    <td className="px-4 py-2.5 text-xs text-zinc-500">{issue.project}</td>
                    <td className="px-4 py-2.5">
                      <span className={`text-xs font-semibold ${
                        issue.priority === "P0" ? "text-red-500" :
                        issue.priority === "P1" ? "text-orange-500" :
                        "text-yellow-500"
                      }`}>{issue.priority}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge status="RUNNING" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-zinc-400">
            詳細內容見 chweb 專案 <code className="font-mono">.ai-company/reports/</code>（本 Dashboard 因跨專案隔離原則不直接顯示漏洞細節）
          </p>
        </section>

        {/* Auto-fix rules */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">最多三次自動修正規則</h2>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-2">
            {[
              "嘗試 1：分析 BLOCKER 原因 → 修正 → 重跑 Gate",
              "嘗試 2：分析前次失敗 → 更換策略 → 修正 → 重跑 Gate",
              "嘗試 3：最保守修正方式 → 重跑 Gate",
              "嘗試 4（若仍失敗）：🛑 自動停止 → 建立問題報告 → 回報 CEO 決策",
            ].map((rule, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className={`text-xs font-mono shrink-0 mt-0.5 ${i === 3 ? "text-red-500" : "text-blue-500"}`}>
                  {i === 3 ? "⛔" : `${i + 1}.`}
                </span>
                <span className="text-xs text-zinc-600 dark:text-zinc-400">{rule}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
