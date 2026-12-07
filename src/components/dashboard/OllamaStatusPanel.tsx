"use client";

import { useState, useEffect } from "react";

interface LoadedModel {
  name: string;
  size_vram: number;
  expires_at: string;
}

interface InstalledModel {
  name: string;
  size: number;
  format: string;
  quantization: string;
  isCompatible: boolean;
  experimental?: boolean;
  purpose?: string;
  recommended?: boolean;
  benchmarkTps?: number;
}

interface HealthData {
  online: boolean;
  baseUrl: string;
  loadedModels: LoadedModel[];
  checkedAt: string;
  concurrency?: { inFlight: number; queued: number };
}

function formatBytes(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(0)} MB`;
  return `${bytes} B`;
}

export function OllamaStatusPanel() {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [models, setModels] = useState<InstalledModel[]>([]);
  const [stopping, setStopping] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  function refresh() {
    setRefreshKey((k) => k + 1);
  }

  // Full data fetch (health + models) — triggered on mount and manual refresh
  useEffect(() => {
    let cancelled = false;

    async function fetchData() {
      try {
        const [hRes, mRes] = await Promise.all([
          fetch("/api/ollama/health"),
          fetch("/api/ollama/models"),
        ]);
        if (cancelled) return;
        if (hRes.ok) setHealth(await hRes.json());
        if (mRes.ok) {
          const d = await mRes.json();
          setModels(d.models ?? []);
        }
        setError(null);
      } catch (err) {
        if (!cancelled) setError(String(err));
      }
    }

    void fetchData();
    return () => { cancelled = true; };
  }, [refreshKey]);

  // Auto-poll health every 3s to keep concurrency badge live
  useEffect(() => {
    const id = setInterval(async () => {
      try {
        const hRes = await fetch("/api/ollama/health");
        if (hRes.ok) setHealth(await hRes.json());
      } catch { /* ignore — full error handled by initial fetch */ }
    }, 3000);
    return () => clearInterval(id);
  }, []);

  async function stopModel(name: string) {
    setStopping(name);
    try {
      await fetch("/api/ollama/stop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: name }),
      });
      refresh();
    } finally {
      setStopping(null);
    }
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 p-4 text-xs text-red-600 dark:text-red-400">
        無法連線至 Ollama：{error}
      </div>
    );
  }

  if (!health) {
    return (
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 text-xs text-zinc-400 text-center">
        載入 Ollama 狀態中...
      </div>
    );
  }

  const compatibleCount = models.filter((m) => m.isCompatible).length;
  const experimentalCount = models.filter((m) => m.experimental).length;

  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-zinc-100 dark:border-zinc-900">
        <div className="flex items-center gap-2.5">
          <div className={`size-2 rounded-full ${health.online ? "bg-emerald-500" : "bg-red-500"}`} />
          <span className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
            Ollama 本地 AI
          </span>
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
            health.online
              ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300"
              : "bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300"
          }`}>
            {health.online ? "Online" : "Offline"}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {health.concurrency && health.online && (
            <span className="text-xs text-zinc-400">
              {health.concurrency.inFlight > 0 ? `推論中 ${health.concurrency.inFlight}` : "閒置"}
              {health.concurrency.queued > 0 ? `，排隊 ${health.concurrency.queued}` : ""}
            </span>
          )}
          <button
            onClick={refresh}
            className="text-xs text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 px-2 py-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            重新整理
          </button>
        </div>
      </div>

      {health.online && (
        <>
          {/* Stats row */}
          <div className="grid grid-cols-3 divide-x divide-zinc-100 dark:divide-zinc-900 border-b border-zinc-100 dark:border-zinc-900">
            <div className="px-4 py-2 text-center">
              <div className="text-lg font-bold text-zinc-800 dark:text-zinc-200">{models.length}</div>
              <div className="text-xs text-zinc-400">已安裝</div>
            </div>
            <div className="px-4 py-2 text-center">
              <div className="text-lg font-bold text-emerald-600">{compatibleCount}</div>
              <div className="text-xs text-zinc-400">相容</div>
            </div>
            <div className="px-4 py-2 text-center">
              <div className="text-lg font-bold text-zinc-500">{health.loadedModels.length}</div>
              <div className="text-xs text-zinc-400">載入中</div>
            </div>
          </div>

          {/* Loaded models */}
          {health.loadedModels.length > 0 && (
            <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-900">
              <div className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">目前載入中</div>
              <div className="space-y-1.5">
                {health.loadedModels.map((m) => (
                  <div key={m.name} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="text-xs font-mono text-violet-600 dark:text-violet-400">{m.name}</span>
                      {m.size_vram > 0 && (
                        <span className="text-xs text-zinc-400">{formatBytes(m.size_vram)} VRAM</span>
                      )}
                    </div>
                    <button
                      onClick={() => stopModel(m.name)}
                      disabled={stopping === m.name}
                      className="text-xs text-red-400 hover:text-red-600 px-2 py-0.5 rounded hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors disabled:opacity-50"
                    >
                      {stopping === m.name ? "卸載中..." : "卸載"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Model list */}
          <div className="px-4 py-3">
            <div className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">
              已安裝模型
            </div>
            <div className="space-y-1">
              {models.map((m) => (
                <div
                  key={m.name}
                  className="flex items-center justify-between gap-3 py-1.5 border-b border-zinc-50 dark:border-zinc-900 last:border-0"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`text-xs font-mono truncate ${
                      m.isCompatible ? "text-zinc-700 dark:text-zinc-300" : "text-zinc-400"
                    }`}>
                      {m.name}
                    </span>
                    {m.experimental && (
                      <span className="text-xs bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 px-1.5 py-0.5 rounded shrink-0">
                        實驗性
                      </span>
                    )}
                    {m.recommended && (
                      <span className="text-xs bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 rounded shrink-0">
                        推薦
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-xs text-zinc-400">
                    {m.benchmarkTps && (
                      <span className="font-mono font-semibold text-violet-600 dark:text-violet-400">
                        {m.benchmarkTps} tok/s
                      </span>
                    )}
                    <span className="font-mono">{formatBytes(m.size)}</span>
                    <span>{m.format}</span>
                    <span className={m.isCompatible ? "text-emerald-500" : "text-red-400"}>
                      {m.isCompatible ? "✓" : "✗"}
                    </span>
                  </div>
                </div>
              ))}
              {experimentalCount > 0 && (
                <p className="text-xs text-zinc-400 mt-2">
                  ✗ = safetensors/nvfp4 格式，需 Benchmark 確認相容性
                </p>
              )}
            </div>
          </div>
        </>
      )}

      {!health.online && (
        <div className="px-4 py-6 text-center">
          <p className="text-sm text-zinc-500 mb-2">Ollama 服務未啟動</p>
          <p className="text-xs text-zinc-400">請執行：<code className="font-mono bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded">ollama serve</code></p>
        </div>
      )}

      <div className="px-4 py-2 border-t border-zinc-100 dark:border-zinc-900 text-xs text-zinc-400">
        {health.baseUrl} · 更新於 {new Date(health.checkedAt).toLocaleTimeString("zh-TW")}
      </div>
    </div>
  );
}
