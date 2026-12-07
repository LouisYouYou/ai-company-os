import { Header } from "@/components/layout/Header";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import {
  Building2, Bot, Wrench, FolderKanban, Users,
  ShieldCheck, AlertTriangle, BarChart3, CheckCircle2, Clock
} from "lucide-react";
import { getCompanyInfo, getQualityGateSummary } from "@/lib/adapters/company";
import { getAgentStats } from "@/lib/adapters/agents";
import { getSkillStats } from "@/lib/adapters/skills";
import { getClientStats } from "@/lib/adapters/clients";
import { getProjectStats } from "@/lib/adapters/projects";
import { getQuotationStats } from "@/lib/adapters/quotations";
import { getTaskStats } from "@/lib/execution/queue";

export default function DashboardPage() {
  const company = getCompanyInfo();
  const agentStats = getAgentStats();
  const skillStats = getSkillStats();
  const clientStats = getClientStats();
  const projectStats = getProjectStats();
  const quotationStats = getQuotationStats();
  const qualityGate = getQualityGateSummary();
  const taskStats = getTaskStats();

  const securityIssues = 7; // from chweb PROJECT-REGISTRY
  const totalRevenue = quotationStats.totalSetupFee;

  const totalTasks = Object.values(taskStats).reduce((s, n) => s + n, 0);
  const completedTasks = taskStats["COMPLETED"] ?? 0;
  const runningTasks = (taskStats["RUNNING"] ?? 0) + (taskStats["REVIEWING"] ?? 0);
  const failedTasks = (taskStats["FAILED"] ?? 0) + (taskStats["TIMED_OUT"] ?? 0) + (taskStats["BLOCKED"] ?? 0);

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Executive Dashboard"
        description="Louis You AI Company — CEO Executive View"
      />

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Key Metrics */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">公司概覽</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <MetricCard label="部門數量" value={company.departments.length} icon={Building2} sub="全功能 11 部門" />
            <MetricCard label="已部署 Agents" value={agentStats.total} icon={Bot} sub={`Claude ${agentStats.claudeCount} · Codex ${agentStats.codexCount}`} />
            <MetricCard label="可用 Skills" value={skillStats.total} icon={Wrench} sub="含 14 個公司 Skills" />
            <MetricCard label="已登錄專案" value={projectStats.total} icon={FolderKanban} sub={`進行中 ${projectStats.active}`} />
          </div>
        </section>

        {/* Business Metrics */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">業務狀況</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <MetricCard label="客戶數量" value={clientStats.total} icon={Users}
              sub={clientStats.demo > 0 ? `含 ${clientStats.demo} 個 DEMO` : "實際客戶"} />
            <MetricCard label="已轉換客戶" value={clientStats.byStatus?.CONVERTED || 0} icon={CheckCircle2}
              variant="success" sub="CONVERTED 狀態" />
            <MetricCard label="報價單數" value={quotationStats.total} icon={BarChart3}
              sub={`示範 ${quotationStats.demo} 份`} />
            <MetricCard label="報價總建置費" value={totalRevenue > 0 ? `TWD ${totalRevenue.toLocaleString()}` : "—"}
              icon={BarChart3} variant={totalRevenue > 0 ? "success" : "default"}
              unknown={totalRevenue === 0}
              sub="累計（含 DEMO）" />
          </div>
        </section>

        {/* Task Center Metrics */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">任務中心</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <MetricCard label="任務總數" value={totalTasks} icon={BarChart3}
              sub={totalTasks === 0 ? "尚未建立任何任務" : "歷史累計"} />
            <MetricCard label="已完成" value={completedTasks} icon={CheckCircle2}
              variant={completedTasks > 0 ? "success" : "default"}
              sub={totalTasks > 0 ? `${Math.round((completedTasks / totalTasks) * 100)}% 完成率` : "—"} />
            <MetricCard label="執行中" value={runningTasks} icon={Clock}
              variant={runningTasks > 0 ? "warning" : "default"}
              sub={runningTasks > 0 ? "RUNNING / REVIEWING" : "目前閒置"} />
            <MetricCard label="失敗/逾時" value={failedTasks} icon={AlertTriangle}
              variant={failedTasks > 0 ? "warning" : "default"}
              sub="FAILED + TIMED_OUT + BLOCKED" />
          </div>
        </section>

        {/* Quality & Security */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">品質 & 安全</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <MetricCard label="品質門禁" value="4 Gate" icon={ShieldCheck} variant="success"
              sub="TypeScript → Codex → CEO" />
            <MetricCard label="安全問題（chweb）" value={securityIssues} icon={AlertTriangle}
              variant="warning" sub="P0×1 P1×3 P2×6 活躍" />
            <MetricCard label="Phase 6 驗收" value="✅ PASS" icon={CheckCircle2} variant="success"
              sub="2026-12-04 通過" />
            <MetricCard label="Ollama 整合驗收" value="✅ PASS" icon={CheckCircle2} variant="success"
              sub="T01-T10 10/10 · 2026-12-07" />
          </div>
        </section>

        {/* Quality Gates */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">品質門禁流程</h2>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 divide-y divide-zinc-100 dark:divide-zinc-800">
            {qualityGate.gates.map((gate, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <span className="text-xs font-mono text-zinc-400 w-4">{i + 1}</span>
                <span className="text-sm text-zinc-700 dark:text-zinc-300">{gate}</span>
                <StatusBadge status="PASS" />
              </div>
            ))}
          </div>
        </section>

        {/* Projects quick view */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">已登錄專案</h2>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 dark:border-zinc-800">
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">專案</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">類型</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">Phase</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">狀態</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50 dark:divide-zinc-900">
                {[
                  { id: "chweb", type: "Web / Next.js", phase: "Phase 4", status: "進行中" },
                  { id: "ai-second-brain", type: "Obsidian 知識庫", phase: "未初始化", status: "進行中" },
                  { id: "ctalk", type: "業務管理", phase: "未初始化", status: "進行中" },
                  { id: "ai-company-os", type: "Dashboard", phase: "Phase 7+", status: "COMPLETED" },
                ].map((p) => (
                  <tr key={p.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors">
                    <td className="px-4 py-2.5 font-mono text-xs text-zinc-700 dark:text-zinc-300">{p.id}</td>
                    <td className="px-4 py-2.5 text-xs text-zinc-500">{p.type}</td>
                    <td className="px-4 py-2.5 text-xs text-zinc-500">{p.phase}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Footer note */}
        <p className="text-xs text-zinc-400 dark:text-zinc-600 pb-4">
          所有資料來源：<code className="font-mono">~/.ai-company/</code>（Markdown + YAML Front Matter）· 本機唯讀 · 僅聽 127.0.0.1:3100
        </p>
      </div>
    </div>
  );
}
