"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface TaskFormProps {
  projects: { id: string; type: string }[];
  departments: { id: string; name: string }[];
  onSuccess?: () => void;
}

export function TaskForm({ projects, departments, onSuccess }: TaskFormProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    project_id: "",
    department: "",
    mode: "readonly" as "readonly" | "analysis" | "modify",
    require_codex_review: false,
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "建立失敗");
      } else {
        setSuccess(true);
        setForm({ title: "", description: "", project_id: "", department: "", mode: "readonly", require_codex_review: false });
        onSuccess?.();
      }
    } catch {
      setError("網路錯誤，請稍後再試");
    } finally {
      setLoading(false);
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
          任務建立成功！
        </div>
      )}

      <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
        <Button type="submit" disabled={loading || !form.title} size="sm">
          {loading ? "建立中..." : "建立任務"}
        </Button>
      </div>
    </form>
  );
}
