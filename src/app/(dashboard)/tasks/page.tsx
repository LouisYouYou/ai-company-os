import { Header } from "@/components/layout/Header";
import { TaskCenter } from "@/components/dashboard/TaskCenter";
import { getDepartments } from "@/lib/adapters/company";
import { getRegisteredProjects } from "@/lib/adapters/projects";

export default function TasksPage() {
  const departments = getDepartments();
  const projects = getRegisteredProjects();

  const projectOptions = projects.map((p) => ({ id: p.id, type: p.type }));
  const deptOptions = departments.map((d) => ({ id: d.id, name: d.name }));

  return (
    <div className="flex flex-col h-full">
      <Header
        title="任務中心"
        description="CEO 任務核准系統 · 預設唯讀分析模式"
      />
      <div className="flex-1 overflow-y-auto p-6 space-y-6">

        {/* Mode explanation */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              mode: "唯讀分析",
              color: "bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800",
              textColor: "text-blue-700 dark:text-blue-300",
              desc: "不需核准，立即執行。只讀取資料，不修改任何檔案。",
            },
            {
              mode: "分析模式",
              color: "bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800",
              textColor: "text-zinc-700 dark:text-zinc-300",
              desc: "不需核准。深度分析，可產出報告，不寫入程式碼。",
            },
            {
              mode: "程式碼修改",
              color: "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800",
              textColor: "text-amber-700 dark:text-amber-300",
              desc: "需 CEO 明確核准。修改程式碼、建立 commit 或其他寫入操作。",
            },
          ].map((m) => (
            <div key={m.mode} className={`rounded-lg border p-3 ${m.color}`}>
              <p className={`text-xs font-semibold mb-1 ${m.textColor}`}>{m.mode}</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{m.desc}</p>
            </div>
          ))}
        </div>

        <TaskCenter projects={projectOptions} departments={deptOptions} />

        {/* Status reference */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">任務狀態說明</h2>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-zinc-50 dark:divide-zinc-900">
                {[
                  { status: "DRAFT", desc: "草稿，尚未提交" },
                  { status: "PENDING_APPROVAL", desc: "等待 CEO 核准（修改模式任務）" },
                  { status: "QUEUED", desc: "已核准，等待執行" },
                  { status: "RUNNING", desc: "執行中" },
                  { status: "REVIEWING", desc: "執行完成，待 Codex 或 CEO 審查" },
                  { status: "COMPLETED", desc: "已完成並通過驗收" },
                  { status: "FAILED", desc: "執行失敗" },
                  { status: "CANCELLED", desc: "已取消" },
                  { status: "BLOCKED", desc: "依賴任務未完成，暫時阻塞" },
                  { status: "TIMED_OUT", desc: "執行超時（唯讀 5m / 分析 10m / 修改 30m）" },
                ].map((item) => (
                  <tr key={item.status} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                    <td className="px-4 py-2.5 w-40">
                      <span className="text-xs font-mono">{item.status}</span>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-zinc-500">{item.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <p className="text-xs text-zinc-400 pb-4">
          任務資料儲存：<code className="font-mono">.ai-company/tasks.db</code>（SQLite，本機）
        </p>
      </div>
    </div>
  );
}
