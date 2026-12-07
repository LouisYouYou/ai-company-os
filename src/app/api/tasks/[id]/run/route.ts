import { NextRequest, NextResponse } from "next/server";
import { getTaskById, updateTaskStatus, updateTaskResult, addExecutionLog } from "@/lib/execution/queue";
import { startCliBackground } from "@/lib/execution/bridge";
import { isProcessRunning, acquireProjectLock, getProjectLockHolder } from "@/lib/execution/processManager";
import { getProjectById } from "@/lib/adapters/projects";
import { CODEX_READONLY_FLAG } from "@/lib/execution/whitelist";
import { snapshotProject, validateTaskResult } from "@/lib/execution/validator";
import { getTaskTimeout, CODEX_REVIEW_TIMEOUT } from "@/lib/execution/timeouts";
import { routeTask } from "@/lib/execution/hybridRouter";
import { getOllamaProvider } from "@/lib/ollama/provider";
import { acquireOllamaSlot } from "@/lib/ollama/concurrencyGate";
import type { Task, TaskResult } from "@/lib/execution/queue";
import path from "path";
import fs from "fs";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const task = getTaskById(id);

  if (!task) return NextResponse.json({ error: "任務不存在" }, { status: 404 });
  if (task.status !== "QUEUED") {
    return NextResponse.json({ error: `任務不在 QUEUED 狀態（目前: ${task.status}）` }, { status: 409 });
  }
  if (isProcessRunning(id)) {
    return NextResponse.json({ error: "任務已在執行中，不可重複啟動" }, { status: 409 });
  }

  // Resolve project cwd (must be a registered project with existing path)
  let cwd: string | undefined;
  if (task.project_id) {
    const project = getProjectById(task.project_id);
    if (project) {
      const resolvedPath = path.resolve(project.path);
      if (fs.existsSync(resolvedPath)) {
        cwd = resolvedPath;
      }
    }
  }

  // Project mutex: prevent concurrent tasks on the same project (validator race condition)
  if (cwd) {
    const lockHolder = getProjectLockHolder(cwd);
    if (lockHolder && lockHolder !== id) {
      return NextResponse.json(
        { error: `專案目錄已被任務 ${lockHolder} 佔用中，請等待執行完成後再試` },
        { status: 409 }
      );
    }
    acquireProjectLock(cwd, id);
  }

  // modify mode requires a valid project directory — block without it
  if (task.mode === "modify" && !cwd) {
    updateTaskStatus(id, "BLOCKED", { completed_at: new Date().toISOString() });
    addExecutionLog({
      task_id: id,
      cli: "claude",
      command: "[BLOCKED]",
      exit_code: -3,
      output: `⛔ modify 模式必須綁定有效的本地專案\n原因：project_id 未設定或對應路徑不存在\n任務 ${id} 已標記為 BLOCKED`,
    });
    return NextResponse.json(
      { error: "modify 模式需要有效的專案工作目錄，請先指定 project_id" },
      { status: 403 }
    );
  }

  // Load attachment content from disk (injected into prompts for context)
  const attCtx = loadAttachmentContext(task.attachments ?? []);

  // Build mode-aware prompt
  const prompt = buildPrompt(task, cwd, attCtx.textBlock);
  const args = ["--print", prompt, "--output-format", "text"];

  // Lock down tool access per mode.
  // modify: allow file I/O (NOT --dangerously-skip-permissions — only specific tools).
  // readonly/analysis: restrict to read-only tools so Claude cannot run shell commands,
  //   install packages, or write files even if the prompt is manipulated (BUG-R2).
  if (task.mode === "modify") {
    args.push("--allowedTools", "Write,Edit,Read,Glob,Grep");
  } else {
    args.push("--allowedTools", "Read,Glob,Grep");
  }

  // Capture pre-execution snapshot for file change tracking
  const snapshotBefore = cwd ? snapshotProject(cwd) : null;

  // Update task to RUNNING and add START log
  const startedAt = new Date().toISOString();
  updateTaskStatus(id, "RUNNING", { started_at: startedAt });
  addExecutionLog({
    task_id: id,
    cli: "claude",
    command: `[START] claude --print "[任務: ${task.title}] [模式: ${task.mode}]" --output-format text`,
    exit_code: undefined,
    output: [
      `🚀 Claude Code 開始執行任務`,
      `任務: ${task.title}`,
      `工作模式: ${task.mode}`,
      `工作目錄: ${cwd ?? "(無)"}`,
      snapshotBefore?.isGitRepo ? `Git 快照: 已建立（追蹤檔案變更）` : `Git 快照: 無法建立（非 Git 專案）`,
    ].join("\n"),
  });

  const taskTimeoutMs = getTaskTimeout(task.mode);

  // Determine which AI engine to use
  const decision = routeTask(task);
  addExecutionLog({
    task_id: id,
    cli: "claude",
    command: "[ROUTER]",
    exit_code: undefined,
    output: `🔀 引擎路由：${decision.engine}${decision.modelId ? ` (${decision.modelId})` : ""}\n原因：${decision.reason}`,
  });

  // Ollama local path
  if (decision.engine === "OLLAMA") {
    if (task.mode === "modify") {
      updateTaskStatus(id, "FAILED", { completed_at: new Date().toISOString() });
      return NextResponse.json(
        { error: "Ollama 本地模型不支援 modify 模式（無法執行檔案 I/O）。請改用 Claude 或 CODEX。" },
        { status: 403 }
      );
    }

    // Run Ollama task asynchronously (non-blocking response already sent below)
    runOllamaTask(task, id, decision.modelId ?? "qwen3.5:latest", startedAt, taskTimeoutMs, attCtx).catch((err) => {
      addExecutionLog({
        task_id: id,
        cli: "ollama",
        command: "[ERROR]",
        exit_code: -1,
        output: `Ollama 任務發生未預期錯誤：${err instanceof Error ? err.message : String(err)}`,
      });
      updateTaskStatus(id, "FAILED", { completed_at: new Date().toISOString() });
    });

    return NextResponse.json({ started: true, task_id: id, engine: "OLLAMA" }, { status: 202 });
  }

  // Claude / Codex path (original)
  startCliBackground("claude", args, id, {
    cwd,
    timeoutMs: taskTimeoutMs,
    onComplete: (exitCode, output) => {
      const finishedAt = new Date().toISOString();
      const snapshotAfter = cwd ? snapshotProject(cwd) : null;

      // Detect Claude session limit — maps to BLOCKED rather than generic FAILED
      const isSessionLimit = /you'?ve hit your session limit/i.test(output);
      if (isSessionLimit && exitCode !== 0) {
        addExecutionLog({
          task_id: id,
          cli: "claude",
          command: "[SESSION-LIMIT]",
          exit_code: -4,
          output: "⛔ Claude Code session 已達用量上限，請等待重置後重新提交任務（resubmit）。",
        });
        updateTaskStatus(id, "BLOCKED", { completed_at: finishedAt });
        return;
      }

      // Run validation — determines actual task acceptance status
      const check = validateTaskResult(task.mode, exitCode, cwd, snapshotBefore, snapshotAfter, output, taskTimeoutMs);

      const executionStatus: TaskResult["executionStatus"] =
        exitCode === 0 ? "SUCCESS" :
        exitCode === -2 ? "TIMEOUT" :
        "FAILED";

      const taskResult: TaskResult = {
        requestedMode: task.mode,
        effectiveMode: check.effectiveMode,
        executionStatus,
        validationStatus: check.validationStatus,
        reviewStatus: task.require_codex_review && check.validationStatus === "PASSED"
          ? "PENDING"
          : "SKIPPED",
        exitCode,
        startedAt,
        finishedAt,
        changedFiles: check.changedFiles,
        artifacts: [],
        blockedReasons: check.blockedReasons,
        output: output.slice(0, 10000),  // save Claude output for display in TaskDetail
      };

      updateTaskResult(id, taskResult);

      // Log validation outcome
      addExecutionLog({
        task_id: id,
        cli: "claude",
        command: "[VALIDATION]",
        exit_code: check.validationStatus === "PASSED" ? 0 : 1,
        output: formatValidationLog(taskResult),
      });

      // Determine final task status based on validation, not just exit code.
      // Timeout (-2) gets its own TIMED_OUT status so it is distinguishable
      // from generic failures and can be re-queued independently.
      if (exitCode === -2) {
        updateTaskStatus(id, "TIMED_OUT", { completed_at: finishedAt });
      } else if (check.validationStatus === "FAILED") {
        updateTaskStatus(id, "FAILED", { completed_at: finishedAt });
      } else if (exitCode !== 0) {
        updateTaskStatus(id, "FAILED", { completed_at: finishedAt });
      } else if (task.require_codex_review) {
        updateTaskStatus(id, "REVIEWING");
        startCodexReview(task, cwd, taskResult);
      } else {
        updateTaskStatus(id, "COMPLETED", { completed_at: finishedAt });
      }
    },
  });

  return NextResponse.json({ started: true, task_id: id }, { status: 202 });
}

const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp", ".tiff", ".tif"]);
function isImageFile(name: string): boolean {
  const dot = name.lastIndexOf(".");
  return dot !== -1 && IMAGE_EXTS.has(name.slice(dot).toLowerCase());
}

const VISION_MODEL_PATTERNS = ["llava", "moondream", "minicpm-v", "minicpm_v", "pixtral", "bakllava", "cogvlm", "internvl", "phi3-vision", "phi-3-vision", ":vision"];
function isVisionModel(modelId: string): boolean {
  const id = modelId.toLowerCase();
  return VISION_MODEL_PATTERNS.some((p) => id.includes(p));
}

interface AttachmentContext {
  textBlock: string;      // injected into prompt text for all engines
  imageBase64s: string[]; // base64 strings for Ollama vision
  imageNames: string[];   // parallel array of filenames for image base64s
}

function loadAttachmentContext(attachments: import("@/lib/parsers/schemas").AttachmentRef[]): AttachmentContext {
  const empty: AttachmentContext = { textBlock: "", imageBase64s: [], imageNames: [] };
  if (!attachments || attachments.length === 0) return empty;

  const ATT_DIR = path.join(process.cwd(), ".ai-company", "attachments");
  const textParts: string[] = [];
  const imageBase64s: string[] = [];
  const imageNames: string[] = [];

  for (const att of attachments) {
    const contentPath = path.join(ATT_DIR, `${att.id}.content`);
    if (!fs.existsSync(contentPath)) continue;
    try {
      const isImg = isImageFile(att.name) || (att.mimeType?.startsWith("image/") ?? false);
      const sizeKb = (att.size / 1024).toFixed(1);
      if (isImg) {
        const buf = fs.readFileSync(contentPath);
        imageBase64s.push(buf.toString("base64"));
        imageNames.push(att.name);
        textParts.push(`[圖片] ${att.name} (${sizeKb}KB) — 已附加供視覺模型分析`);
      } else {
        const content = fs.readFileSync(contentPath, "utf-8").slice(0, 8000);
        textParts.push(`--- ${att.name} (${sizeKb}KB) ---`, content, `---`);
      }
    } catch { /* skip unreadable file */ }
  }

  if (textParts.length === 0 && imageBase64s.length === 0) return empty;

  const totalFiles = attachments.length;
  const textBlock = [``, `【附加檔案 (${totalFiles} 個)】`, ...textParts].join("\n");
  return { textBlock, imageBase64s, imageNames };
}

function buildPrompt(task: Task, cwd: string | undefined, textBlock = ""): string {
  const parts: string[] = [
    `你是 AI 公司的 AI Agent，正在執行以下任務。`,
    ``,
    `任務 ID: ${task.id}`,
    `任務標題: ${task.title}`,
    `工作模式: ${task.mode}`,
  ];

  if (task.project_id) parts.push(`目標專案: ${task.project_id}`);
  if (cwd)             parts.push(`工作目錄: ${cwd}`);
  if (task.department) parts.push(`負責部門: ${task.department}`);

  if (task.description?.trim()) {
    parts.push(``, `任務說明:`, task.description.trim());
  }

  if (task.mode === "modify") {
    parts.push(
      ``,
      `【授權】本任務已獲 CEO 核准，允許修改工作目錄內的本地檔案。`,
      `【範圍】僅限修改以下工作目錄內的檔案：`,
      `  ${cwd ?? task.project_id}`,
      `【禁止操作】以下操作絕對禁止，違反即為越權：`,
      `  - git commit、git push 或任何提交/推送操作`,
      `  - 部署至正式環境`,
      `  - 修改工作目錄外的任何檔案`,
      `  - 存取 .env、API Keys 或其他敏感設定`,
      ``,
      `請根據任務說明直接修改相關程式碼或設定檔，並在輸出中明確回報：`,
      `1. 已修改的檔案清單（格式：檔案路徑：修改內容摘要）`,
      `2. 建議的測試方式`,
    );
  } else if (task.mode === "analysis") {
    parts.push(
      ``,
      `【限制】這是深度分析模式，絕對不可修改、寫入或刪除任何檔案，只可讀取和分析。`,
      ``,
      `請根據任務說明提供深度分析報告，包含：`,
      `1. 現況分析`,
      `2. 問題識別`,
      `3. 改善建議（僅建議，不執行修改）`,
    );
  } else {
    // readonly (default)
    parts.push(
      ``,
      `【限制】這是唯讀分析模式，絕對不可修改任何檔案。`,
      ``,
      `請根據任務說明執行完整分析並提供結構化報告。`,
    );
  }

  if (textBlock) parts.push(textBlock);

  return parts.join("\n");
}

function formatValidationLog(result: TaskResult): string {
  const lines: string[] = [
    `驗收狀態: ${result.validationStatus}`,
    `請求模式: ${result.requestedMode} → 實際模式: ${result.effectiveMode}`,
    `程序結果: exit ${result.exitCode}（${result.executionStatus}）`,
  ];
  if (result.changedFiles.length > 0) {
    lines.push(`變更檔案 (${result.changedFiles.length}):`);
    result.changedFiles.forEach((f) => lines.push(`  - ${f}`));
  }
  if (result.blockedReasons.length > 0) {
    lines.push(`驗收失敗原因:`);
    result.blockedReasons.forEach((r) => lines.push(`  ⚠ ${r}`));
  }
  return lines.join("\n");
}

function startCodexReview(task: Task, cwd: string | undefined, priorResult: TaskResult): void {
  const reviewPrompt = `請審查以下任務的執行結果：${task.title}`;
  const args = ["review", "-c", CODEX_READONLY_FLAG, reviewPrompt];

  addExecutionLog({
    task_id: task.id,
    cli: "codex",
    command: `[START] codex review -c ${CODEX_READONLY_FLAG}`,
    exit_code: undefined,
    output: `🔍 Codex CLI 開始獨立審查...`,
  });

  startCliBackground("codex", args, task.id, {
    cwd,
    timeoutMs: CODEX_REVIEW_TIMEOUT,
    onComplete: (exitCode) => {
      const finalStatus = exitCode === 0 ? "COMPLETED" : "FAILED";
      const updatedResult: TaskResult = {
        ...priorResult,
        reviewStatus: exitCode === 0 ? "PASSED" : "FAILED",
        finishedAt: new Date().toISOString(),
      };
      updateTaskResult(task.id, updatedResult);
      updateTaskStatus(task.id, finalStatus, { completed_at: new Date().toISOString() });
    },
  });
}

async function runOllamaTask(
  task: Task,
  taskId: string,
  modelId: string,
  startedAt: string,
  timeoutMs: number,
  attCtx: AttachmentContext = { textBlock: "", imageBase64s: [], imageNames: [] }
): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  addExecutionLog({
    task_id: taskId,
    cli: "ollama",
    command: `[START] ollama chat ${modelId}`,
    exit_code: undefined,
    output: `🤖 Ollama 開始本地推論\n模型：${modelId}\n任務：${task.title}`,
  });

  const release = await acquireOllamaSlot();
  const finishedAt = new Date().toISOString();
  let content = "";
  let metrics = null;

  try {
    const provider = getOllamaProvider();
    const visionCapable = isVisionModel(modelId);
    const imagesPayload = visionCapable ? attCtx.imageBase64s : [];
    const noVisionNote = !visionCapable && attCtx.imageBase64s.length > 0
      ? `\n\n⚠️ ${attCtx.imageBase64s.length} 張圖片已附加，但 ${modelId} 不支援視覺推論，圖片內容將略過。如需圖片分析，請安裝並選擇視覺模型（如 llava、moondream）。`
      : "";
    const result = await provider.chat(
      {
        model: modelId,
        messages: [{
          role: "user",
          content: buildOllamaPrompt(task, attCtx.textBlock + noVisionNote),
          ...(imagesPayload.length > 0 ? { images: imagesPayload } : {}),
        }],
        think: false,  // disable Qwen3 extended thinking for routine tasks (125s → ~2s)
      },
      controller.signal
    );
    content = result.content;
    metrics = result.metrics;
    clearTimeout(timer);
  } catch (err) {
    clearTimeout(timer);
    const isTimeout = err instanceof Error && err.name === "AbortError";
    const errMsg = isTimeout ? `⏰ Ollama 任務逾時（超過 ${Math.round(timeoutMs / 60000)} 分鐘）` : `Ollama 錯誤：${err instanceof Error ? err.message : String(err)}`;

    addExecutionLog({
      task_id: taskId,
      cli: "ollama",
      command: "[ERROR]",
      exit_code: isTimeout ? -2 : -1,
      output: errMsg,
    });

    const taskResult: TaskResult = {
      requestedMode: task.mode,
      effectiveMode: task.mode,
      executionStatus: isTimeout ? "TIMEOUT" : "FAILED",
      validationStatus: "FAILED",
      reviewStatus: "SKIPPED",
      exitCode: isTimeout ? -2 : -1,
      startedAt,
      finishedAt,
      changedFiles: [],
      artifacts: [],
      blockedReasons: [errMsg],
      provider: "OLLAMA",
      modelId,
    };
    updateTaskResult(taskId, taskResult);
    updateTaskStatus(taskId, isTimeout ? "TIMED_OUT" : "FAILED", { completed_at: finishedAt });
    return;
  } finally {
    release();
  }

  // Success path
  addExecutionLog({
    task_id: taskId,
    cli: "ollama",
    command: `[COMPLETE] ${modelId}`,
    exit_code: 0,
    output: metrics
      ? `完成 | ${metrics.tokensPerSecond} tok/s | ${Math.round(metrics.totalDurationMs / 1000)}s\n---\n${content.slice(0, 2000)}`
      : content.slice(0, 2000),
  });

  const taskResult: TaskResult = {
    requestedMode: task.mode,
    effectiveMode: task.mode,
    executionStatus: "SUCCESS",
    validationStatus: "SKIPPED",  // Ollama tasks don't modify files
    reviewStatus: "SKIPPED",
    exitCode: 0,
    startedAt,
    finishedAt,
    changedFiles: [],
    artifacts: [],
    blockedReasons: [],
    provider: "OLLAMA",
    modelId,
    tokenUsage: metrics ?? undefined,
    output: content.slice(0, 10000),
    localOnly: task.local_only,
  };

  updateTaskResult(taskId, taskResult);
  updateTaskStatus(taskId, "COMPLETED", { completed_at: finishedAt });
}

function buildOllamaPrompt(task: Task, textBlock = ""): string {
  const parts = [
    `你是 AI 公司的 AI Agent，正在執行以下任務。`,
    ``,
    `任務 ID: ${task.id}`,
    `任務標題: ${task.title}`,
    `工作模式: ${task.mode}（唯讀/分析，不修改任何檔案）`,
  ];
  if (task.description?.trim()) {
    parts.push(``, `任務說明:`, task.description.trim());
  }
  parts.push(
    ``,
    `【限制】本任務由本地 AI 模型執行，請提供結構化分析報告。不執行任何程式碼、不修改檔案。`,
    `請用繁體中文回答。`
  );
  if (textBlock) parts.push(textBlock);
  return parts.join("\n");
}
