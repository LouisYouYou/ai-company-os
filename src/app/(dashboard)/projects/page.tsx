import { Header } from "@/components/layout/Header";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { FolderKanban, AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { getRegisteredProjects, getProjectStats } from "@/lib/adapters/projects";

export default function ProjectsPage() {
  const projects = getRegisteredProjects();
  const stats = getProjectStats();

  return (
    <div className="flex flex-col h-full">
      <Header
        title="專案管理"
        description={`${stats.total} 個已登錄專案`}
      />
      <div className="flex-1 overflow-y-auto p-6 space-y-6">

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <MetricCard label="已登錄專案" value={stats.total} icon={FolderKanban} />
          <MetricCard label="進行中" value={stats.active} icon={Clock} variant="default" />
          <MetricCard label="已初始化" value={stats.initialized} icon={CheckCircle2} variant="success"
            sub="有 AI Company 結構" />
          <MetricCard label="建設中" value={stats.building} icon={AlertTriangle} variant="warning" />
        </div>

        {/* Project cards */}
        <section className="space-y-4">
          {projects.map((project) => (
            <div key={project.id} className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <code className="text-sm font-semibold font-mono text-zinc-900 dark:text-zinc-100">{project.id}</code>
                    {typeof project.ai_company_phase === "number" && (
                      <span className="text-xs bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded font-medium">
                        Phase {project.ai_company_phase}
                      </span>
                    )}
                    {project.ai_company_phase === "未初始化" && (
                      <span className="text-xs bg-zinc-100 dark:bg-zinc-900 text-zinc-500 px-2 py-0.5 rounded">未初始化</span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-500">{project.type}</p>
                  <p className="text-xs text-zinc-400 font-mono mt-0.5">{project.path}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-xs px-2 py-0.5 rounded font-medium ${
                    project.security_level === "HIGH" ? "bg-red-50 dark:bg-red-950 text-red-600 dark:text-red-400" :
                    "bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400"
                  }`}>
                    {project.security_level}
                  </span>
                  <StatusBadge status={project.status} />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Tech stack */}
                <div>
                  <p className="text-xs font-medium text-zinc-500 mb-1.5">技術棧</p>
                  <div className="flex flex-wrap gap-1">
                    {project.tech_stack.map((t) => (
                      <span key={t} className="text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 px-1.5 py-0.5 rounded">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Departments */}
                <div>
                  <p className="text-xs font-medium text-zinc-500 mb-1.5">活躍部門</p>
                  <div className="flex flex-wrap gap-1">
                    {project.departments_active.map((d) => (
                      <span key={d} className="text-xs bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 px-1.5 py-0.5 rounded">
                        {d}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Constraints */}
              {project.special_constraints.length > 0 && (
                <div className="mt-4 pt-4 border-t border-zinc-100 dark:border-zinc-800">
                  <p className="text-xs font-medium text-zinc-500 mb-1.5">特殊限制</p>
                  <div className="space-y-1">
                    {project.special_constraints.map((c, i) => (
                      <div key={i} className="flex items-start gap-1.5">
                        <span className="text-red-400 text-xs mt-0.5">❌</span>
                        <span className="text-xs text-zinc-600 dark:text-zinc-400">{c}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Security issues */}
              {project.active_security_issues && project.active_security_issues.length > 0 && (
                <div className="mt-3 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3 py-2 flex items-start gap-2">
                  <AlertTriangle className="size-3.5 text-amber-500 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-medium text-amber-700 dark:text-amber-400">活躍安全問題</p>
                    <p className="text-xs text-amber-600 dark:text-amber-500 mt-0.5">
                      {project.active_security_issues.join(" · ")}
                    </p>
                  </div>
                </div>
              )}
            </div>
          ))}
        </section>

        {/* Note */}
        <p className="text-xs text-zinc-400 pb-4">
          資料來源：<code className="font-mono">~/.ai-company/PROJECT-REGISTRY.md</code>
        </p>
      </div>
    </div>
  );
}
