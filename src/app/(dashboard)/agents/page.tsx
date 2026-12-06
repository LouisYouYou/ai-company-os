import { Header } from "@/components/layout/Header";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { Bot, Cpu } from "lucide-react";
import { getAllAgents, getAgentStats } from "@/lib/adapters/agents";
import { getAllSkills } from "@/lib/adapters/skills";

const CATEGORY_ORDER = ["指揮層", "技術工程部", "設計體驗部", "行銷推廣部", "品質保證部", "安全合規部", "產品規劃部", "專案管理部", "AI/ML 研究部", "DevOps 自動化部", "業務提案部", "工控自動化部", "其他"];

export default function AgentsPage() {
  const agents = getAllAgents();
  const stats = getAgentStats();
  const skills = getAllSkills();

  const byCategory = CATEGORY_ORDER.reduce((acc, cat) => {
    const list = agents.filter((a) => a.category === cat);
    if (list.length > 0) acc[cat] = list;
    return acc;
  }, {} as Record<string, typeof agents>);

  const companySkills = skills.filter((s) => s.category === "公司營運");

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Agents"
        description={`${stats.total} 個已部署 Agent · ${skills.length} 個 Skills`}
      />
      <div className="flex-1 overflow-y-auto p-6 space-y-6">

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <MetricCard label="總 Agent 數" value={stats.total} icon={Bot} />
          <MetricCard label="Claude Agents" value={stats.claudeCount} icon={Bot} sub="~/.claude/agents/" />
          <MetricCard label="Codex Agents" value={stats.codexCount} icon={Cpu} sub="~/.codex/agents/" />
          <MetricCard label="Skills 總數" value={skills.length} icon={Cpu} sub="~/.claude/skills/" />
        </div>

        {/* Source legend */}
        <div className="flex items-center gap-4 text-xs text-zinc-500">
          <div className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-blue-500 inline-block" />
            Claude Agents（.md）
          </div>
          <div className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-violet-500 inline-block" />
            Codex Agents（.toml）
          </div>
          <div className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-zinc-300 dark:bg-zinc-700 inline-block" />
            狀態：installed = 已部署
          </div>
        </div>

        {/* Agents by category */}
        {Object.entries(byCategory).map(([category, categoryAgents]) => (
          <section key={category}>
            <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">
              {category} <span className="font-normal normal-case">({categoryAgents.length})</span>
            </h2>
            <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-100 dark:border-zinc-800">
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500 w-8">#</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">名稱</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500 hidden md:table-cell">說明</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500 w-20">來源</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500 w-24">狀態</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-50 dark:divide-zinc-900">
                  {categoryAgents.map((agent, i) => (
                    <tr key={agent.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors">
                      <td className="px-4 py-2 text-xs text-zinc-400 font-mono">{i + 1}</td>
                      <td className="px-4 py-2">
                        <div className="flex items-center gap-2">
                          {agent.emoji && <span className="text-sm">{agent.emoji}</span>}
                          <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">{agent.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2 text-xs text-zinc-500 hidden md:table-cell max-w-xs truncate">
                        {agent.description}
                      </td>
                      <td className="px-4 py-2">
                        <span className={`text-xs font-mono px-1.5 py-0.5 rounded ${
                          agent.source === "claude"
                            ? "bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
                            : "bg-violet-50 text-violet-600 dark:bg-violet-950 dark:text-violet-400"
                        }`}>
                          {agent.source}
                        </span>
                      </td>
                      <td className="px-4 py-2">
                        <StatusBadge status={agent.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}

        {/* Company Skills */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">
            公司 Skills（{companySkills.length}）
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {companySkills.map((skill) => (
              <div key={skill.id} className="flex items-start gap-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 py-3">
                <code className="text-xs font-mono text-blue-600 dark:text-blue-400 mt-0.5 shrink-0">{skill.trigger}</code>
                <div>
                  <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200">{skill.name}</p>
                  <p className="text-xs text-zinc-500 mt-0.5">{skill.purpose}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Note */}
        <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3">
          <p className="text-xs text-amber-700 dark:text-amber-400">
            <strong>說明：</strong>「已部署」（installed）表示檔案存在於 agent 目錄。「已驗證可呼叫」需在 Claude Code 實際執行後確認。本 Dashboard 不假造執行成功紀錄。
          </p>
        </div>
      </div>
    </div>
  );
}
