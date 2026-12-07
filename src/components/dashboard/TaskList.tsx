"use client";

import { useState, useEffect, useCallback } from "react";
import { StatusBadge } from "./StatusBadge";
import { TaskDetail } from "./TaskDetail";
import { Button } from "@/components/ui/button";

interface Task {
  id: string;
  title: string;
  description?: string;
  project_id?: string;
  department?: string;
  mode: string;
  status: string;
  approval_required: boolean;
  approved_by?: string;
  require_codex_review: boolean;
  ai_engine?: string;
  ollama_model?: string;
  local_only?: boolean;
  execution_result?: string;
  created_at: string;
  updated_at: string;
}

interface TaskListProps {
  refresh?: number;
}

export function TaskList({ refresh }: TaskListProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<Record<string, string | null>>({}); // taskId → action
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string | null>(null);
  const [filterEngine, setFilterEngine] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const fetchTasks = useCallback(async () => {
    try {
      const res = await fetch("/api/tasks");
      const data = await res.json();
      setTasks(data.tasks || []);
      setStats(data.stats || {});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchTasks(); }, [fetchTasks, refresh]);

  // Auto-poll while any task is RUNNING or REVIEWING
  useEffect(() => {
    const hasActive = tasks.some((t) => t.status === "RUNNING" || t.status === "REVIEWING");
    if (!hasActive) return;
    const timer = setInterval(fetchTasks, 3000);
    return () => clearInterval(timer);
  }, [tasks, fetchTasks]);

  async function callAction(taskId: string, action: string, extra?: Record<string, string>) {
    setBusy((b) => ({ ...b, [taskId]: action }));
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      if (!res.ok) {
        const data = await res.json();
        alert(`操作失敗：${data.error || "未知錯誤"}`);
      }
      await fetchTasks();
    } finally {
      setBusy((b) => ({ ...b, [taskId]: null }));
    }
  }

  async function runTask(taskId: string) {
    setBusy((b) => ({ ...b, [taskId]: "run" }));
    try {
      const res = await fetch(`/api/tasks/${taskId}/run`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json();
        alert(`啟動失敗：${data.error || "未知錯誤"}`);
      }
      await fetchTasks();
    } finally {
      setBusy((b) => ({ ...b, [taskId]: null }));
    }
  }

  function isBusy(taskId: string): boolean {
    return busy[taskId] != null;
  }

  if (loading) {
    return <div className="text-xs text-zinc-400 py-8 text-center">載入任務中...</div>;
  }

  if (tasks.length === 0) {
    return (
      <div className="text-xs text-zinc-400 py-12 text-center">
        尚無任務記錄。使用上方表單建立第一個任務。
      </div>
    );
  }

  const q = searchQuery.trim().toLowerCase();
  const visibleTasks = tasks.filter((t) => {
    if (filterStatus && t.status !== filterStatus) return false;
    if (filterEngine) {
      const engine = t.ai_engine ?? "AUTO";
      if (filterEngine === "OLLAMA" && engine !== "OLLAMA") return false;
      if (filterEngine === "CLAUDE" && engine !== "CLAUDE" && engine !== "AUTO") return false;
    }
    if (q && !t.title.toLowerCase().includes(q) && !t.description?.toLowerCase().includes(q)) return false;
    return true;
  });

  const hasActiveFilter = filterStatus !== null || filterEngine !== null || q.length > 0;

  return (
    <div className="space-y-2">
      {/* Search input */}
      <div className="relative mb-1">
        <input
          type="text"
          placeholder="搜尋任務標題或說明..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full text-sm bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-2 pl-8 text-zinc-700 dark:text-zinc-300 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-400 dark:focus:ring-blue-600"
        />
        <svg className="absolute left-2.5 top-2.5 size-3.5 text-zinc-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </div>

      {/* Stats row — click to filter by status */}
      {Object.keys(stats).length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-3">
          {Object.entries(stats).map(([status, count]) => (
            <button
              key={status}
              onClick={() => setFilterStatus(filterStatus === status ? null : status)}
              className={`flex items-center gap-1.5 px-2 py-1 rounded-lg transition-colors ${
                filterStatus === status
                  ? "ring-2 ring-blue-400 dark:ring-blue-600 bg-blue-50 dark:bg-blue-950/40"
                  : "hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              <StatusBadge status={status} />
              <span className="text-xs text-zinc-500">{count}</span>
            </button>
          ))}
          {/* Engine quick-filter */}
          <div className="flex items-center gap-1 ml-auto">
            {["OLLAMA", "CLAUDE"].map((eng) => (
              <button
                key={eng}
                onClick={() => setFilterEngine(filterEngine === eng ? null : eng)}
                className={`text-xs px-2 py-1 rounded-lg transition-colors ${
                  filterEngine === eng
                    ? eng === "OLLAMA"
                      ? "bg-violet-100 dark:bg-violet-950 text-violet-700 dark:text-violet-300 ring-2 ring-violet-400"
                      : "bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-300 ring-2 ring-zinc-400"
                    : "text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                }`}
              >
                {eng}
              </button>
            ))}
            {hasActiveFilter && (
              <button
                onClick={() => { setFilterStatus(null); setFilterEngine(null); setSearchQuery(""); }}
                className="text-xs text-zinc-400 hover:text-zinc-600 px-2 py-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                清除篩選
              </button>
            )}
          </div>
        </div>
      )}

      {selectedId && (
        <TaskDetail
          taskId={selectedId}
          onClose={() => { setSelectedId(null); fetchTasks(); }}
        />
      )}

      {visibleTasks.length === 0 && hasActiveFilter && (
        <div className="text-xs text-zinc-400 py-8 text-center">
          目前篩選條件無符合任務。
          <button onClick={() => { setFilterStatus(null); setFilterEngine(null); setSearchQuery(""); }} className="ml-1 underline hover:text-zinc-600">清除篩選</button>
        </div>
      )}

      {visibleTasks.map((task) => (
        <div
          key={task.id}
          className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors"
          onClick={() => setSelectedId(task.id)}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <code className="text-xs font-mono text-zinc-400 shrink-0">{task.id}</code>
                <StatusBadge status={task.status} />
                {task.mode === "modify" && (
                  <span className="text-xs bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 px-1.5 py-0.5 rounded">
                    修改模式
                  </span>
                )}
                {task.mode === "analysis" && (
                  <span className="text-xs bg-sky-50 dark:bg-sky-950 text-sky-600 dark:text-sky-400 px-1.5 py-0.5 rounded">
                    分析模式
                  </span>
                )}
                {task.require_codex_review && (
                  <span className="text-xs bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400 px-1.5 py-0.5 rounded">
                    Codex 審查
                  </span>
                )}
                {task.ai_engine === "OLLAMA" && (
                  <span className="text-xs bg-violet-50 dark:bg-violet-950 text-violet-600 dark:text-violet-400 px-1.5 py-0.5 rounded">
                    Ollama{task.ollama_model ? ` · ${task.ollama_model.split(":")[0]}` : ""}
                  </span>
                )}
                {task.ai_engine === "CODEX" && (
                  <span className="text-xs bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 px-1.5 py-0.5 rounded">
                    Codex
                  </span>
                )}
                {task.local_only && (
                  <span className="text-xs bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 rounded">
                    Local-only
                  </span>
                )}
                <OllamaTpsTag executionResult={task.execution_result} />
              </div>
              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200 truncate">{task.title}</p>
              {task.description && (
                <p className="text-xs text-zinc-500 mt-0.5 line-clamp-2">{task.description}</p>
              )}
              <div className="flex items-center gap-3 mt-1.5">
                {task.project_id && (
                  <span className="text-xs text-zinc-400 font-mono">{task.project_id}</span>
                )}
                {task.department && (
                  <span className="text-xs text-zinc-400">{task.department}</span>
                )}
                <span className="text-xs text-zinc-300 dark:text-zinc-700">
                  {new Date(task.created_at).toLocaleString("zh-TW")}
                </span>
              </div>
            </div>

            {/* Per-status action buttons */}
            <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
              <TaskActions
                task={task}
                busy={isBusy(task.id)}
                currentAction={busy[task.id] ?? null}
                onAction={(action, extra) => callAction(task.id, action, extra)}
                onRun={() => runTask(task.id)}
                onViewDetail={() => setSelectedId(task.id)}
              />
            </div>
          </div>

          {/* Running indicator */}
          {(task.status === "RUNNING" || task.status === "REVIEWING") && (
            <div className="mt-2 flex items-center gap-2">
              <span className="inline-flex h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
              <span className="text-xs text-blue-500">
                {task.status === "REVIEWING"
                  ? "Codex 審查中..."
                  : task.ai_engine === "OLLAMA"
                  ? "Ollama 本地推論中..."
                  : "Claude Code 執行中..."}
              </span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

interface TaskActionsProps {
  task: Task;
  busy: boolean;
  currentAction: string | null;
  onAction: (action: string, extra?: Record<string, string>) => void;
  onRun: () => void;
  onViewDetail: () => void;
}

function TaskActions({ task, busy, currentAction, onAction, onRun, onViewDetail }: TaskActionsProps) {
  const label = (s: string) => busy && currentAction === s ? "處理中..." : s;

  switch (task.status) {
    case "DRAFT":
      return (
        <>
          <Button size="sm" className="text-xs h-7"
            disabled={busy}
            onClick={() => onAction("submit")}
          >
            {label("提交執行")}
          </Button>
          <Button size="sm" variant="ghost" className="text-xs h-7 text-zinc-400 hover:text-red-500"
            disabled={busy}
            onClick={() => onAction("cancel")}
          >
            取消
          </Button>
        </>
      );

    case "PENDING_APPROVAL":
      return (
        <>
          <Button size="sm" variant="outline" className="text-xs h-7 text-emerald-600 border-emerald-300 hover:bg-emerald-50 dark:border-emerald-700 dark:hover:bg-emerald-950"
            disabled={busy}
            onClick={() => onAction("approve", { approved_by: "CEO" })}
          >
            {label("CEO 核准")}
          </Button>
          <Button size="sm" variant="ghost" className="text-xs h-7 text-zinc-400 hover:text-red-500"
            disabled={busy}
            onClick={() => onAction("reject")}
          >
            拒絕
          </Button>
        </>
      );

    case "QUEUED":
      return (
        <>
          <Button size="sm" className="text-xs h-7 bg-blue-600 hover:bg-blue-700"
            disabled={busy}
            onClick={onRun}
          >
            {busy && currentAction === "run" ? "啟動中..." : "▶ 開始執行"}
          </Button>
          <Button size="sm" variant="ghost" className="text-xs h-7 text-zinc-400 hover:text-red-500"
            disabled={busy}
            onClick={() => onAction("cancel")}
          >
            取消
          </Button>
        </>
      );

    case "RUNNING":
      return (
        <>
          <Button size="sm" variant="outline" className="text-xs h-7"
            onClick={onViewDetail}
          >
            即時日誌
          </Button>
          <Button size="sm" variant="ghost" className="text-xs h-7 text-red-400 hover:text-red-600"
            disabled={busy}
            onClick={() => onAction("cancel")}
          >
            {label("取消執行")}
          </Button>
        </>
      );

    case "REVIEWING":
      return (
        <Button size="sm" variant="outline" className="text-xs h-7"
          onClick={onViewDetail}
        >
          審查進度
        </Button>
      );

    case "COMPLETED":
      return (
        <Button size="sm" variant="outline" className="text-xs h-7 text-emerald-600 border-emerald-300 dark:border-emerald-700"
          onClick={onViewDetail}
        >
          查看成果
        </Button>
      );

    case "FAILED":
    case "BLOCKED":
      return (
        <>
          <Button size="sm" variant="outline" className="text-xs h-7"
            onClick={onViewDetail}
          >
            查看原因
          </Button>
          <Button size="sm" variant="ghost" className="text-xs h-7 text-amber-500 hover:text-amber-700"
            disabled={busy}
            onClick={() => onAction("resubmit")}
          >
            {label("重新提交")}
          </Button>
        </>
      );

    case "TIMED_OUT":
      return (
        <>
          <Button size="sm" variant="outline" className="text-xs h-7"
            onClick={onViewDetail}
          >
            查看原因
          </Button>
          <Button size="sm" variant="ghost" className="text-xs h-7 text-amber-500 hover:text-amber-700"
            disabled={busy}
            onClick={() => onAction("resubmit")}
          >
            {label("重新提交")}
          </Button>
        </>
      );

    case "CANCELLED":
      return (
        <Button size="sm" variant="ghost" className="text-xs h-7 text-zinc-400 hover:text-zinc-700"
          disabled={busy}
          onClick={() => onAction("resubmit")}
        >
          {label("重新提交")}
        </Button>
      );

    default:
      return null;
  }
}

function OllamaTpsTag({ executionResult }: { executionResult?: string }) {
  if (!executionResult) return null;
  let tps: number | null = null;
  try {
    const result = JSON.parse(executionResult) as { provider?: string; tokenUsage?: { tokensPerSecond?: number } };
    if (result.provider === "OLLAMA" && result.tokenUsage?.tokensPerSecond) {
      tps = result.tokenUsage.tokensPerSecond;
    }
  } catch {
    // ignore parse errors
  }
  if (!tps) return null;
  return (
    <span className="text-xs text-violet-500 dark:text-violet-400 font-mono">
      {tps} tok/s
    </span>
  );
}
