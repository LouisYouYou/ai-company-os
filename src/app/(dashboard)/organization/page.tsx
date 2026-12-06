import { Header } from "@/components/layout/Header";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { getDepartments, getDepartmentAgents } from "@/lib/adapters/company";

const DEPT_DOT_COLORS: Record<string, string> = {
  "技術工程部": "bg-blue-400",
  "設計體驗部": "bg-purple-400",
  "行銷推廣部": "bg-orange-400",
  "品質保證部": "bg-emerald-400",
  "安全合規部": "bg-red-400",
  "產品規劃部": "bg-cyan-400",
  "專案管理部": "bg-zinc-400",
  "AI/ML 研究部": "bg-violet-400",
  "DevOps 自動化部": "bg-sky-400",
  "業務提案部": "bg-amber-400",
  "工控自動化部": "bg-stone-400",
};

export default function OrganizationPage() {
  const departments = getDepartments();
  const deptAgents = getDepartmentAgents();

  return (
    <div className="flex flex-col h-full">
      <Header
        title="組織架構"
        description={`Louis You AI Company · ${departments.length} 個部門`}
      />

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* CEO tier */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">指揮層</h2>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Louis You — CEO</p>
                <p className="text-xs text-zinc-500 mt-0.5">總決策者 · 核准所有程式碼修改、部署、客戶聯絡</p>
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-800">
              <p className="text-xs text-zinc-500 font-medium mb-2">主要指揮工具</p>
              <div className="flex flex-wrap gap-2">
                <span className="text-xs bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 px-2 py-1 rounded">Claude Code (claude-sonnet-4-6)</span>
                <span className="text-xs bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 px-2 py-1 rounded">Agents Orchestrator</span>
                <span className="text-xs bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 px-2 py-1 rounded">Codex CLI 0.169.0（獨立審查）</span>
              </div>
            </div>
          </div>
        </section>

        {/* Departments grid */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">11 個部門</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {departments.map((dept) => {
              const agents = deptAgents[dept.name] || [];
              const dotColor = DEPT_DOT_COLORS[dept.name] || "bg-zinc-400";
              return (
                <div key={dept.id} className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4">
                  <div className="flex items-start gap-2 mb-2">
                    <span className="text-xs font-mono text-zinc-400 mt-0.5 w-6 shrink-0">{dept.id}</span>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className={`size-1.5 rounded-full ${dotColor} shrink-0`} />
                        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{dept.name}</p>
                      </div>
                      <p className="text-xs text-zinc-500 mt-0.5">{dept.core_responsibilities}</p>
                    </div>
                  </div>
                  <div className="mt-3">
                    <p className="text-xs text-zinc-400 font-medium mb-1.5">可用 Agents（{agents.length}）</p>
                    <div className="flex flex-wrap gap-1">
                      {agents.slice(0, 6).map((a) => (
                        <span key={a} className="text-xs bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800 px-1.5 py-0.5 rounded">
                          {a}
                        </span>
                      ))}
                      {agents.length > 6 && (
                        <span className="text-xs text-zinc-400">+{agents.length - 6} 更多</span>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-xs text-zinc-400">適用：{dept.applicable_projects}</span>
                    <StatusBadge status="installed" />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Workflow note */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">任務協調原則</h2>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-2">
            {[
              "雙引擎審查：重要程式碼同時由 Claude Code 與 Codex CLI 審查",
              "分析與修改分離：分析類直接執行；修改類需 CEO 核准",
              "結果記錄義務：所有 Agent 執行結果記錄至 EXECUTION-LOG.md",
              "最多三次自動修正：超過限制停止並回報 CEO，不得無限循環",
              "部門交接文件：跨部門傳遞必須有標準交接記錄",
            ].map((rule, i) => (
              <div key={i} className="flex items-start gap-2 text-sm">
                <span className="text-blue-500 mt-0.5">•</span>
                <span className="text-zinc-600 dark:text-zinc-400">{rule}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
