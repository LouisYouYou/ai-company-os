"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Paperclip, X as XIcon } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Client-side mirror of hybridRouter.ts routing rules — used for live preview only
const CODE_KW     = /程式碼|code|function|bug|error|typescript|javascript|python|api|debug|refactor/i;
const RESEARCH_KW = /研究|分析|investigate|analysis|report|compare|survey|deep/i;
const DOCUMENT_KW = /摘要|summary|文件|document|classify|分類|draft|translation/i;

interface RoutePreview { engine: string; model?: string }

function previewRoute(form: {
  title: string; description: string; mode: string;
  ai_engine: string; require_codex_review: boolean; local_only: boolean;
}): RoutePreview | null {
  if (form.ai_engine !== "AUTO") return null;
  const text = `${form.title} ${form.description}`;
  if (form.local_only) {
    const model = CODE_KW.test(text) ? "qwen2.5-coder:7b" : RESEARCH_KW.test(text) ? "qwen3:14b" : "qwen3.5:latest";
    return { engine: "OLLAMA", model };
  }
  if (form.mode === "modify" || form.require_codex_review) return { engine: "CLAUDE" };
  if (form.mode === "analysis") {
    return RESEARCH_KW.test(text) ? { engine: "OLLAMA", model: "qwen3:14b" } : { engine: "CLAUDE" };
  }
  if (form.mode === "readonly") {
    if (CODE_KW.test(text))     return { engine: "OLLAMA", model: "qwen2.5-coder:7b" };
    if (DOCUMENT_KW.test(text)) return { engine: "OLLAMA", model: "qwen3.5:latest" };
  }
  return { engine: "CLAUDE" };
}

interface TaskFormProps {
  projects: { id: string; type: string }[];
  departments: { id: string; name: string }[];
  onSuccess?: () => void;
}

export function TaskForm({ projects, departments, onSuccess }: TaskFormProps) {
  const [loading, setLoading] = useState(false);
  const [loadingRun, setLoadingRun] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [successMsg, setSuccessMsg] = useState("任務建立成功！");
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [attachments, setAttachments] = useState<{ id: string; name: string; size: number }[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    title: "",
    description: "",
    project_id: "",
    department: "",
    mode: "readonly" as "readonly" | "analysis" | "modify",
    require_codex_review: false,
    ai_engine: "AUTO" as "AUTO" | "CLAUDE" | "CODEX" | "OLLAMA",
    ollama_model: "",
    local_only: false,
  });

  useEffect(() => {
    if (form.ai_engine !== "OLLAMA") return;
    fetch("/api/ollama/models")
      .then((r) => r.json())
      .then((d) => {
        const names = (d.models ?? [])
          .filter((m: { isCompatible: boolean }) => m.isCompatible)
          .map((m: { name: string }) => m.name);
        setOllamaModels(names);
      })
      .catch(() => setOllamaModels([]));
  }, [form.ai_engine]);

  const EMPTY_FORM = { title: "", description: "", project_id: "", department: "", mode: "readonly" as const, require_codex_review: false, ai_engine: "AUTO" as const, ollama_model: "", local_only: false };

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    if (attachments.length + files.length > 5) {
      setError("最多 5 個附件");
      return;
    }
    setUploadingFile(true);
    setError(null);
    try {
      const fd = new FormData();
      for (const f of Array.from(files)) fd.append("files", f);
      const res = await fetch("/api/attachments", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "上傳失敗"); return; }
      setAttachments((prev) => [...prev, ...data.attachments]);
    } catch {
      setError("上傳失敗，請稍後再試");
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function removeAttachment(id: string) {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  }

  async function buildPayload() {
    return { ...form, ollama_model: form.ollama_model || undefined, project_id: form.project_id || undefined, department: form.department || undefined, attachments };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);
    try {
      const res = await fetch("/api/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(await buildPayload()) });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "建立失敗"); return; }
      setSuccessMsg("任務建立成功！");
      setSuccess(true);
      setForm(EMPTY_FORM);
      setAttachments([]);
      onSuccess?.();
    } catch {
      setError("網路錯誤，請稍後再試");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateAndRun() {
    setLoadingRun(true);
    setError(null);
    setSuccess(false);
    try {
      // Step 1: create
      const createRes = await fetch("/api/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(await buildPayload()) });
      const createData = await createRes.json();
      if (!createRes.ok) { setError(createData.error || "建立失敗"); return; }
      const taskId: string = createData.task.id;

      // Step 2: submit (DRAFT → QUEUED)
      const submitRes = await fetch(`/api/tasks/${taskId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "submit" }) });
      if (!submitRes.ok) { setError("提交失敗，任務已建立為草稿"); return; }

      // Step 3: run (QUEUED → RUNNING)
      const runRes = await fetch(`/api/tasks/${taskId}/run`, { method: "POST" });
      const runData = await runRes.json();
      if (!runRes.ok) { setError(runData.error || "啟動失敗，任務已進入佇列"); return; }

      setSuccessMsg(`任務已啟動（${taskId.slice(0, 8)}）`);
      setSuccess(true);
      setForm(EMPTY_FORM);
      setAttachments([]);
      onSuccess?.();
    } catch {
      setError("網路錯誤，請稍後再試");
    } finally {
      setLoadingRun(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="title" className="text-xs">任務標題 <span className="text-red-500">*</span></Label>
        <Input
          id="title"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          placeholder="描述要執行的任務..."
          className="text-sm"
          required
          maxLength={200}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="description" className="text-xs">任務說明</Label>
        <Textarea
          id="description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="詳細說明任務目標、範圍、背景..."
          className="text-sm min-h-[80px] resize-none"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-xs">目標專案</Label>
          <Select value={form.project_id} onValueChange={(v) => setForm({ ...form, project_id: v ?? "" })}>
            <SelectTrigger className="text-sm">
              <SelectValue placeholder="選擇專案（可選）" />
            </SelectTrigger>
            <SelectContent>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  <span className="font-mono text-xs">{p.id}</span>
                  <span className="text-zinc-500 ml-2 text-xs">{p.type}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">工作部門</Label>
          <Select value={form.department} onValueChange={(v) => setForm({ ...form, department: v ?? "" })}>
            <SelectTrigger className="text-sm">
              <SelectValue placeholder="選擇部門（可選）" />
            </SelectTrigger>
            <SelectContent>
              {departments.map((d) => (
                <SelectItem key={d.id} value={d.name}>{d.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs">工作模式</Label>
        <Select value={form.mode} onValueChange={(v) => setForm({ ...form, mode: v as typeof form.mode })}>
          <SelectTrigger className="text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="readonly">唯讀分析（不需核准）</SelectItem>
            <SelectItem value="analysis">分析模式（不需核准）</SelectItem>
            <SelectItem value="modify">程式碼修改（需 CEO 核准）</SelectItem>
          </SelectContent>
        </Select>
        {form.mode === "modify" && (
          <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
            ⚠️ 修改模式需要 CEO 明確核准後才會執行
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs">AI 引擎</Label>
        <Select value={form.ai_engine} onValueChange={(v) => setForm({ ...form, ai_engine: v as typeof form.ai_engine, ollama_model: "", local_only: false })}>
          <SelectTrigger className="text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="AUTO">AUTO（自動路由）</SelectItem>
            <SelectItem value="CLAUDE">Claude Code</SelectItem>
            <SelectItem value="CODEX">Codex CLI</SelectItem>
            <SelectItem value="OLLAMA">Ollama 本地模型</SelectItem>
          </SelectContent>
        </Select>
        {form.ai_engine === "OLLAMA" && (
          <p className="text-xs text-violet-600 dark:text-violet-400 mt-1">
            本地推論：任務由 127.0.0.1:11434 執行，不傳送至雲端
          </p>
        )}
        {/* Live routing preview for AUTO mode */}
        {form.ai_engine === "AUTO" && (() => {
          const preview = previewRoute(form);
          if (!preview) return null;
          const isOllama = preview.engine === "OLLAMA";
          return (
            <p className={`text-xs mt-1 ${isOllama ? "text-violet-600 dark:text-violet-400" : "text-blue-600 dark:text-blue-400"}`}>
              → 預計路由至 {preview.engine}{preview.model ? ` (${preview.model})` : ""}
            </p>
          );
        })()}
      </div>

      {form.ai_engine === "OLLAMA" && (
        <>
          <div className="space-y-1.5">
            <Label className="text-xs">本地模型</Label>
            <Select value={form.ollama_model} onValueChange={(v) => setForm({ ...form, ollama_model: v ?? "" })}>
              <SelectTrigger className="text-sm">
                <SelectValue placeholder="自動選擇（依任務類型）" />
              </SelectTrigger>
              <SelectContent>
                {ollamaModels.length === 0 ? (
                  <SelectItem value="" disabled>載入模型清單中...</SelectItem>
                ) : (
                  ollamaModels.map((name) => (
                    <SelectItem key={name} value={name}>
                      <span className="font-mono text-xs">{name}</span>
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="local_only"
              checked={form.local_only}
              onChange={(e) => setForm({ ...form, local_only: e.target.checked })}
              className="size-4 rounded"
            />
            <Label htmlFor="local_only" className="text-xs cursor-pointer">
              Local-only（禁止 Cloud fallback，資料不離開本機）
            </Label>
          </div>
        </>
      )}

      {/* File attachments */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label className="text-xs">附件（最多 5 個，每個 100KB，純文字/程式碼）</Label>
          <button
            type="button"
            disabled={uploadingFile || attachments.length >= 5}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Paperclip className="size-3" />
            {uploadingFile ? "上傳中..." : "新增檔案"}
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".txt,.md,.ts,.tsx,.js,.jsx,.py,.go,.rs,.java,.json,.yaml,.yml,.toml,.csv,.sql,.sh,.conf,.xml,.html,.css,.scss,.graphql"
          className="hidden"
          onChange={handleFileSelect}
        />
        {attachments.length > 0 && (
          <ul className="space-y-1">
            {attachments.map((att) => (
              <li key={att.id} className="flex items-center gap-2 rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-2.5 py-1.5">
                <Paperclip className="size-3 text-zinc-400 shrink-0" />
                <span className="text-xs text-zinc-700 dark:text-zinc-300 truncate flex-1">{att.name}</span>
                <span className="text-xs text-zinc-400 shrink-0">{(att.size / 1024).toFixed(1)}KB</span>
                <button type="button" onClick={() => removeAttachment(att.id)} className="shrink-0 text-zinc-400 hover:text-red-500">
                  <XIcon className="size-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id="codex"
          checked={form.require_codex_review}
          onChange={(e) => setForm({ ...form, require_codex_review: e.target.checked })}
          className="size-4 rounded"
        />
        <Label htmlFor="codex" className="text-xs cursor-pointer">需要 Codex CLI 獨立審查</Label>
      </div>

      {error && (
        <div className="rounded-md bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 p-3 text-xs text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-md bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-600 dark:text-emerald-400">
          {successMsg}
        </div>
      )}

      <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
        {form.mode !== "modify" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading || loadingRun || !form.title}
            onClick={handleCreateAndRun}
            className="text-blue-600 border-blue-300 hover:bg-blue-50 dark:border-blue-700 dark:hover:bg-blue-950 dark:text-blue-400"
          >
            {loadingRun ? "執行中..." : "▶ 建立並執行"}
          </Button>
        )}
        <Button type="submit" disabled={loading || loadingRun || !form.title} size="sm">
          {loading ? "建立中..." : "建立任務"}
        </Button>
      </div>
    </form>
  );
}
