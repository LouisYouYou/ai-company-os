"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { StatusBadge } from "./StatusBadge";
import { X, Terminal, RefreshCw, CheckCircle2, XCircle, AlertCircle, FileEdit, Paperclip } from "lucide-react";
import type { TaskResult } from "@/lib/execution/queue";

interface ExecutionLog {
  id: string;
  cli: string;
  command: string;
  exit_code: number | null;
  output: string;
  created_at: string;
}

interface AttachmentRef { id: string; name: string; size: number }

interface Task {
  id: string;
  title: string;
  description?: string;
  status: string;
  mode: string;
  project_id?: string;
  department?: string;
  approved_by?: string;
  require_codex_review: boolean;
  created_at: string;
  started_at?: string;
  completed_at?: string;
  execution_result?: string;
  attachments?: AttachmentRef[];
}

interface TaskDetailProps {
  taskId: string;
  onClose: () => void;
}

const ACTIVE_STATUSES = new Set(["RUNNING", "REVIEWING"]);
const TERMINAL_STATUSES = new Set(["COMPLETED", "FAILED", "CANCELLED", "BLOCKED", "TIMED_OUT"]);

export function TaskDetail({ taskId, onClose }: TaskDetailProps) {
  const [task, setTask] = useState<Task | null>(null);
  const [logs, setLogs] = useState<ExecutionLog[]>([]);
  const [loading, setLoading] = useState(true);
  const logsEndRef = useRef<HTMLDivElement>(null);

  const fetchDetail = useCallback(async () => {
    try {
      const res = await fetch(`/api/tasks/${taskId}`);
      const data = await res.json();
      setTask(data.task ?? null);
      setLogs(data.logs ?? []);
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => { fetchDetail(); }, [fetchDetail]);

  useEffect(() => {
    if (!task) return;
    if (!ACTIVE_STATUSES.has(task.status)) return;
    const timer = setInterval(fetchDetail, 3000);
    return () => clearInterval(timer);
  }, [task, fetchDetail]);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
        <div className="bg-white dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800 p-6 w-full max-w-2xl">
          <p className="text-sm text-zinc-500 text-center">載入中...</p>
        </div>
      </div>
    );
  }

  if (!task) return null;

  const isActive = ACTIVE_STATUSES.has(task.status);
  const isTerminal = TERMINAL_STATUSES.has(task.status);
  const result: TaskResult | null = task.execution_result
    ? (() => { try { return JSON.parse(task.execution_result!) as TaskResult; } catch { return null; } })()
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4">
      <div className="bg-white dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800 w-full max-w-2xl max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 p-4 border-b border-zinc-100 dark:border-zinc-800">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-0.5 flex-wrap">
              <code className="text-xs font-mono text-zinc-400">{taskId}</code>
              <StatusBadge status={task.status} />
              {isActive && (
                <span className="inline-flex items-center gap-1 text-xs text-blue-500">
                  <RefreshCw className="size-3 animate-spin" />
                  即時更新中
                </span>
              )}
            </div>
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-100 truncate">
              {task.title}
            </p>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Task metadata */}
        <div className="px-4 py-3 border-b border-zinc-50 dark:border-zinc-900 grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
          {[
            ["請求模式", task.mode],
            ["核准者", task.approved_by ?? "—"],
            ["專案", task.project_id ?? "—"],
            ["部門", task.department ?? "—"],
            ["開始", task.started_at ? new Date(task.started_at).toLocaleTimeString("zh-TW") : "—"],
            ["完成", task.completed_at ? new Date(task.completed_at).toLocaleTimeString("zh-TW") : "—"],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center gap-2">
              <span className="text-zinc-400 w-14 shrink-0">{k}</span>
              <span className="text-zinc-600 dark:text-zinc-400 truncate">{v}</span>
            </div>
          ))}
          {task.require_codex_review && (
            <div className="col-span-2 flex items-center gap-1.5 mt-1">
              <span className="text-xs bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400 px-1.5 py-0.5 rounded">
                需要 Codex 獨立審查
              </span>
            </div>
          )}
        </div>

        {/* Task description */}
        {task.description?.trim() && (
          <div className="px-4 py-2 border-b border-zinc-50 dark:border-zinc-900">
            <p className="text-xs text-zinc-500 whitespace-pre-wrap">{task.description}</p>
          </div>
        )}

        {/* Attachments */}
        {task.attachments && task.attachments.length > 0 && (
          <div className="px-4 py-2 border-b border-zinc-50 dark:border-zinc-900">
            <div className="flex items-center gap-1.5 mb-1.5">
              <Paperclip className="size-3 text-zinc-400" />
              <span className="text-xs font-semibold text-zinc-500">附件 ({task.attachments.length})</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {task.attachments.map((att) => (
                <span key={att.id} className="inline-flex items-center gap-1 text-xs bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 rounded px-2 py-0.5">
                  <Paperclip className="size-2.5" />
                  {att.name}
                  <span className="text-blue-400 ml-0.5">{(att.size / 1024).toFixed(1)}KB</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Execution result panel — shown after task finishes */}
        {result && isTerminal && (
          <ExecutionResultPanel result={result} />
        )}

        {/* Execution logs */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="flex items-center gap-2 mb-3">
            <Terminal className="size-3.5 text-zinc-400" />
            <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
              執行日誌
            </span>
            {isActive && (
              <span className="text-xs text-zinc-400">(3 秒自動更新)</span>
            )}
            {isTerminal && logs.length > 0 && (
              <span className="text-xs text-zinc-400">共 {logs.length} 筆記錄</span>
            )}
          </div>

          {logs.length === 0 ? (
            <div className="flex flex-col items-center gap-2 text-zinc-400 py-8 justify-center">
              <Terminal className="size-5 opacity-30" />
              <span className="text-xs">
                {isActive ? "等待執行日誌..." : "尚無執行記錄"}
              </span>
            </div>
          ) : (
            <div className="space-y-2">
              {logs.map((log) => (
                <LogEntry key={log.id} log={log} />
              ))}
              <div ref={logsEndRef} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ExecutionResultPanel({ result }: { result: TaskResult }) {
  const isValidationPassed = result.validationStatus === "PASSED";
  const isValidationFailed = result.validationStatus === "FAILED";

  return (
    <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-800 space-y-3">
      {/* Mode & validation row */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-zinc-400">模式</span>
          <span className="font-mono bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded text-zinc-700 dark:text-zinc-300">
            {result.requestedMode}
          </span>
          {result.effectiveMode !== result.requestedMode && (
            <>
              <span className="text-zinc-300">→</span>
              <span className="font-mono bg-amber-100 dark:bg-amber-900 px-1.5 py-0.5 rounded text-amber-700 dark:text-amber-300">
                {result.effectiveMode}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-zinc-400">程序</span>
          <span className={`font-mono px-1.5 py-0.5 rounded ${
            result.executionStatus === "SUCCESS"
              ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300"
              : "bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300"
          }`}>
            exit {result.exitCode} ({result.executionStatus})
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          {isValidationPassed ? (
            <CheckCircle2 className="size-3.5 text-emerald-500" />
          ) : isValidationFailed ? (
            <XCircle className="size-3.5 text-red-500" />
          ) : (
            <AlertCircle className="size-3.5 text-zinc-400" />
          )}
          <span className={`font-semibold ${
            isValidationPassed ? "text-emerald-600 dark:text-emerald-400" :
            isValidationFailed ? "text-red-600 dark:text-red-400" :
            "text-zinc-500"
          }`}>
            驗收{isValidationPassed ? "通過" : isValidationFailed ? "失敗" : "略過"}
          </span>
        </div>

        {result.reviewStatus !== "SKIPPED" && (
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-zinc-400">Codex 審查</span>
            <span className={`px-1.5 py-0.5 rounded ${
              result.reviewStatus === "PASSED" ? "bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400" :
              result.reviewStatus === "FAILED" ? "bg-red-50 dark:bg-red-950 text-red-600 dark:text-red-400" :
              "bg-zinc-100 dark:bg-zinc-800 text-zinc-500"
            }`}>
              {result.reviewStatus === "PENDING" ? "等待中" : result.reviewStatus}
            </span>
          </div>
        )}
      </div>

      {/* Important distinction notice */}
      <div className={`text-xs px-2.5 py-1.5 rounded flex items-center gap-2 ${
        isValidationPassed
          ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
          : isValidationFailed
          ? "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300"
          : "bg-zinc-50 dark:bg-zinc-900 text-zinc-500"
      }`}>
        {isValidationPassed
          ? "✅ 程序完成 + 任務驗收通過"
          : isValidationFailed
          ? "⚠ 程序完成，但任務驗收失敗（Exit 0 ≠ 驗收通過）"
          : "ℹ 程序完成，驗收略過"}
      </div>

      {/* Ollama token metrics */}
      {result.provider === "OLLAMA" && (
        <div className="rounded-lg bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800 px-3 py-2">
          <div className="text-xs font-semibold text-violet-600 dark:text-violet-400 mb-1.5">本地 AI 推論指標</div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-zinc-400">Provider</span>
              <span className="font-mono text-violet-600 dark:text-violet-400">Ollama</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-zinc-400">模型</span>
              <span className="font-mono text-violet-600 dark:text-violet-400 truncate">{result.modelId ?? "—"}</span>
            </div>
            {result.tokenUsage && (
              <>
                <div className="flex items-center gap-2">
                  <span className="text-zinc-400">速度</span>
                  <span className="font-mono font-semibold text-violet-700 dark:text-violet-300">
                    {result.tokenUsage.tokensPerSecond} tok/s
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-zinc-400">總耗時</span>
                  <span className="font-mono text-zinc-600 dark:text-zinc-400">
                    {(result.tokenUsage.totalDurationMs / 1000).toFixed(1)}s
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-zinc-400">輸入 tokens</span>
                  <span className="font-mono text-zinc-600 dark:text-zinc-400">{result.tokenUsage.promptTokens}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-zinc-400">輸出 tokens</span>
                  <span className="font-mono text-zinc-600 dark:text-zinc-400">{result.tokenUsage.completionTokens}</span>
                </div>
              </>
            )}
            {result.localOnly && (
              <div className="col-span-2 text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">
                Local-only：已確認未轉送至雲端
              </div>
            )}
          </div>
        </div>
      )}

      {/* Changed files */}
      {result.changedFiles.length > 0 && (
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <FileEdit className="size-3 text-blue-500" />
            <span className="text-xs font-semibold text-zinc-500">
              變更檔案（{result.changedFiles.length}）
            </span>
          </div>
          <ul className="space-y-0.5">
            {result.changedFiles.map((f) => (
              <li key={f} className="text-xs font-mono text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/30 px-2 py-0.5 rounded">
                {f}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Blocked reasons / warnings */}
      {result.blockedReasons.length > 0 && (() => {
        const allWarnings = result.blockedReasons.every((r) => r.startsWith("⚠"));
        return (
          <div>
            <div className={`text-xs font-semibold mb-1 ${
              allWarnings ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400"
            }`}>
              {allWarnings ? "驗收警告" : "驗收失敗原因"}
            </div>
            <ul className="space-y-0.5">
              {result.blockedReasons.map((r, i) => (
                <li key={i} className={`text-xs px-2 py-1 rounded ${
                  r.startsWith("⚠")
                    ? "text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30"
                    : "text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/30"
                }`}>
                  {r}
                </li>
              ))}
            </ul>
          </div>
        );
      })()}

      {/* Task output (AI response for Ollama; CLI output for Claude/Codex) */}
      {result.output && result.output.trim().length > 0 && (
        <div>
          <div className={`text-xs font-semibold mb-1.5 ${
            result.provider === "OLLAMA"
              ? "text-violet-600 dark:text-violet-400"
              : "text-zinc-500 dark:text-zinc-400"
          }`}>
            {result.provider === "OLLAMA" ? "AI 回應內容" : "執行輸出"}
          </div>
          <pre className="text-xs font-mono text-zinc-600 dark:text-zinc-300 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded px-3 py-2 whitespace-pre-wrap break-words max-h-96 overflow-y-auto leading-relaxed">
            {result.output}
          </pre>
        </div>
      )}
    </div>
  );
}

function LogEntry({ log }: { log: ExecutionLog }) {
  const isStart      = log.command.startsWith("[START]");
  const isProgress   = log.command.startsWith("[PROGRESS]");
  const isTimeout    = log.command.startsWith("[TIMEOUT]");
  const isValidation = log.command.startsWith("[VALIDATION]");
  const isBlocked    = log.command.startsWith("[BLOCKED]");
  const isError      = log.exit_code != null && log.exit_code !== 0;
  const isSuccess    = log.exit_code === 0;

  const headerCls = isStart
    ? "bg-blue-50 dark:bg-blue-950/40 border-blue-100 dark:border-blue-900"
    : isValidation && isSuccess
    ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-100 dark:border-emerald-900"
    : isValidation && isError
    ? "bg-red-50 dark:bg-red-950/30 border-red-100 dark:border-red-900"
    : isProgress
    ? "bg-zinc-50 dark:bg-zinc-900 border-zinc-100 dark:border-zinc-800"
    : isTimeout || isBlocked || isError
    ? "bg-red-50 dark:bg-red-950/30 border-red-100 dark:border-red-900"
    : isSuccess
    ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-100 dark:border-emerald-900"
    : "bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800";

  const exitLabel = log.exit_code == null
    ? null
    : log.exit_code === 0
    ? <span className="text-xs font-mono font-semibold text-emerald-500">exit 0 ✓</span>
    : <span className="text-xs font-mono font-semibold text-red-500">exit {log.exit_code} ✗</span>;

  return (
    <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden text-xs">
      <div className={`flex items-center gap-2 px-3 py-1.5 border-b ${headerCls}`}>
        <Terminal className="size-3 text-zinc-400 shrink-0" />
        <code className="font-mono text-zinc-600 dark:text-zinc-400 flex-1 truncate">
          {log.command}
        </code>
        {exitLabel}
        <span className="text-zinc-300 dark:text-zinc-700 shrink-0">
          {new Date(log.created_at).toLocaleTimeString("zh-TW")}
        </span>
      </div>
      {log.output && (
        <pre className="p-3 font-mono text-zinc-600 dark:text-zinc-400 whitespace-pre-wrap break-all bg-white dark:bg-zinc-950 max-h-64 overflow-y-auto leading-relaxed">
          {log.output}
        </pre>
      )}
    </div>
  );
}
