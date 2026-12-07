import { execSync } from "child_process"; /*turbopackIgnore: true*/

export interface ProjectSnapshot {
  cwd: string;
  timestamp: number;
  gitStatus: string | null;
  isGitRepo: boolean;
}

export interface TokenMetrics {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  tokensPerSecond: number;
  totalDurationMs: number;
  loadDurationMs: number;
}

export interface TaskResult {
  requestedMode: string;
  effectiveMode: string;
  executionStatus: "SUCCESS" | "FAILED" | "TIMEOUT" | "BLOCKED";
  validationStatus: "PASSED" | "FAILED" | "SKIPPED";
  reviewStatus: "PENDING" | "PASSED" | "FAILED" | "SKIPPED";
  exitCode: number;
  startedAt: string;
  finishedAt: string;
  changedFiles: string[];
  artifacts: string[];
  blockedReasons: string[];
  // Ollama / hybrid engine fields (optional — backward-compatible with old tasks)
  provider?: "CLAUDE" | "CODEX" | "OLLAMA";
  modelId?: string;
  tokenUsage?: TokenMetrics;
  localOnly?: boolean;
  output?: string;
}

export function snapshotProject(cwd: string): ProjectSnapshot {
  const timestamp = Date.now();
  let gitStatus: string | null = null;
  let isGitRepo = false;

  try {
    gitStatus = execSync("git status --porcelain --untracked-files=all", {
      cwd,
      timeout: 10_000,
      encoding: "utf8",
    });
    isGitRepo = true;
  } catch {
    isGitRepo = false;
  }

  return { cwd, timestamp, gitStatus, isGitRepo };
}

export function detectChangedFiles(
  before: ProjectSnapshot,
  after: ProjectSnapshot
): string[] {
  if (!before.isGitRepo || !after.isGitRepo) return [];

  const beforeLines = new Set((before.gitStatus ?? "").split("\n").filter(Boolean));
  const afterLines = (after.gitStatus ?? "").split("\n").filter(Boolean);

  // Files that appear/changed in after vs before — isolates task-generated changes
  return afterLines
    .filter((line) => !beforeLines.has(line))
    .map((line) => line.slice(3).trim());
}

type ValidationCheck = Pick<
  TaskResult,
  "validationStatus" | "changedFiles" | "blockedReasons" | "effectiveMode"
>;

export function validateTaskResult(
  mode: string,
  exitCode: number,
  cwd: string | undefined,
  snapshotBefore: ProjectSnapshot | null,
  snapshotAfter: ProjectSnapshot | null,
  output: string,
  timeoutMs?: number
): ValidationCheck {
  const changedFiles =
    snapshotBefore && snapshotAfter
      ? detectChangedFiles(snapshotBefore, snapshotAfter)
      : [];

  if (exitCode === -2) {
    const mins = timeoutMs ? Math.round(timeoutMs / 60000) : 5;
    return {
      validationStatus: "FAILED",
      changedFiles,  // preserve any files written before the kill
      blockedReasons: [`任務執行逾時（超過 ${mins} 分鐘）`],
      effectiveMode: mode,
    };
  }

  if (exitCode !== 0) {
    return {
      validationStatus: "FAILED",
      changedFiles,
      blockedReasons: [`程序以非零退出碼結束（exit ${exitCode}）`],
      effectiveMode: mode,
    };
  }

  // readonly / analysis: validate no files were modified (security check)
  if (mode === "readonly" || mode === "analysis") {
    if (changedFiles.length > 0) {
      return {
        validationStatus: "FAILED",
        changedFiles,
        blockedReasons: [
          `唯讀/分析模式下 ${changedFiles.length} 個檔案被意外修改`,
          `違規檔案：${changedFiles.join(", ")}`,
        ],
        effectiveMode: mode,
      };
    }
    return {
      validationStatus: "PASSED",
      changedFiles: [],
      blockedReasons: [],
      effectiveMode: mode,
    };
  }

  // modify: validate that files were actually changed (exit 0 ≠ task acceptance)
  if (mode === "modify") {
    if (!cwd) {
      return {
        validationStatus: "FAILED",
        changedFiles: [],
        blockedReasons: ["修改模式需要有效的專案工作目錄（project_id 未設定或路徑無效）"],
        effectiveMode: mode,
      };
    }

    if (changedFiles.length === 0) {
      const isAnalysisOutput =
        /分析報告|建議修改|問題清單|analysis report|recommendations/i.test(output);
      const reasons: string[] = [
        "modify 模式任務未產生任何檔案變更（Exit 0 不代表任務驗收完成）",
      ];
      if (isAnalysisOutput) {
        reasons.push("輸出內容疑似為分析報告，而非實際程式碼修改紀錄");
      }
      reasons.push(
        "若原本已符合要求而無須修改，請提供實際驗證證據並透過管理介面手動標記完成"
      );
      return {
        validationStatus: "FAILED",
        changedFiles: [],
        blockedReasons: reasons,
        effectiveMode: mode,
      };
    }

    // BUG-R4: Distinguish code modifications from documentation/report-only additions.
    // If every changed file is a document extension, the agent likely produced an
    // analysis report rather than actual code changes.
    const DOC_EXTS = new Set([".md", ".txt", ".log", ".csv", ".rst", ".adoc", ".pdf"]);
    const getExt = (f: string) => { const d = f.lastIndexOf("."); return d === -1 ? "" : f.slice(d).toLowerCase(); };
    const codeFiles = changedFiles.filter((f) => !DOC_EXTS.has(getExt(f)));
    const docFiles  = changedFiles.filter((f) =>  DOC_EXTS.has(getExt(f)));

    if (codeFiles.length === 0) {
      return {
        validationStatus: "FAILED",
        changedFiles,
        blockedReasons: [
          `modify 任務未修改任何程式碼或設定檔（僅偵測到文件/報告類變更：${changedFiles.slice(0, 5).join(", ")}${changedFiles.length > 5 ? "…" : ""}）`,
          "AI Agent 可能僅產出分析報告而未執行實際程式碼修改",
          "若此行為符合預期，請透過管理介面手動標記驗收完成",
        ],
        effectiveMode: mode,
      };
    }

    // Code was modified — PASS, but warn if doc files were also added
    const warnings: string[] = [];
    if (docFiles.length > 0) {
      warnings.push(
        `⚠ 除程式碼修改外，偵測到 ${docFiles.length} 個文件類新增檔案：${docFiles.join(", ")}`
      );
    }

    return {
      validationStatus: "PASSED",
      changedFiles,
      blockedReasons: warnings,
      effectiveMode: mode,
    };
  }

  return {
    validationStatus: "SKIPPED",
    changedFiles,
    blockedReasons: [],
    effectiveMode: mode,
  };
}
