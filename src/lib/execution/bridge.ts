import { spawn } from "child_process"; /*turbopackIgnore: true*/
import { isAllowedCommand, type CliName } from "./whitelist";
import { getProjectById } from "@/lib/adapters/projects";
import { addExecutionLog } from "./queue";
import { registerProcess, cancelProcess, cleanupProcess } from "./processManager";

export interface ExecuteResult {
  success: boolean;
  output: string;
  exitCode: number;
  masked: boolean;
}

const CLI_PATHS: Record<CliName, string> = {
  claude: "claude",
  codex:  "codex",
};

// Synchronous (awaitable) execution — for short-lived commands like --version
export async function executeCliCommand(
  cli: CliName,
  args: string[],
  taskId: string,
  projectId?: string
): Promise<ExecuteResult> {
  if (!isAllowedCommand(cli, args)) {
    return { success: false, output: "指令不在允許清單中", exitCode: 1, masked: false };
  }

  if (projectId) {
    const project = getProjectById(projectId);
    if (!project) {
      return { success: false, output: `專案 ${projectId} 未在登錄冊中`, exitCode: 1, masked: false };
    }
  }

  const cliPath = CLI_PATHS[cli];

  return new Promise((resolve) => {
    let output = "";
    let errorOutput = "";

    const proc = spawn(/*turbopackIgnore: true*/ cliPath, args, {
      env:     { ...process.env },
      timeout: 30_000,
      shell:   false,
    });

    proc.stdout.on("data", (data: Buffer) => { output += data.toString(); });
    proc.stderr.on("data", (data: Buffer) => { errorOutput += data.toString(); });

    proc.on("close", (code) => {
      const exitCode = code ?? 1;
      const combined = output + (errorOutput ? `\nSTDERR:\n${errorOutput}` : "");
      const maskedOutput = maskSensitiveOutput(combined);

      addExecutionLog({
        task_id: taskId,
        cli,
        command: `${cli} ${args.join(" ")}`,
        exit_code: exitCode,
        output: maskedOutput.slice(0, 4096),
      });

      resolve({ success: exitCode === 0, output: maskedOutput, exitCode, masked: true });
    });

    proc.on("error", (err) => {
      addExecutionLog({
        task_id: taskId,
        cli,
        command: `${cli} ${args.join(" ")}`,
        exit_code: -1,
        output: `程序啟動失敗: ${err.message}`,
      });
      resolve({ success: false, output: `CLI 無法執行: ${err.message}`, exitCode: -1, masked: false });
    });
  });
}

export interface BackgroundOptions {
  cwd?: string;
  timeoutMs?: number;
  onComplete?: (exitCode: number, output: string) => void;
}

// Background (non-blocking) execution.
// Pass timeoutMs: 0 for persistent services (e.g. MCP servers) that must not be killed.
export function startCliBackground(
  cli: CliName,
  args: string[],
  taskId: string,
  options: BackgroundOptions = {}
): void {
  const cliPath = CLI_PATHS[cli];
  // 0 means no timeout (persistent service); undefined falls back to 300 s.
  const timeoutMs = options.timeoutMs === undefined ? 300_000 : options.timeoutMs;
  const startTime = Date.now();

  let output = "";
  let errorOutput = "";
  let lastProgressAt = Date.now();

  // Guard: ensures onComplete fires exactly once even when timer and close race.
  let _timedOut = false;

  const proc = spawn(/*turbopackIgnore: true*/ cliPath, args, {
    env:   { ...process.env },
    cwd:   options.cwd,
    shell: false,
  });

  registerProcess(taskId, proc);

  // Only set a timer when timeoutMs > 0 (skip for persistent MCP services)
  const timer = timeoutMs > 0 ? setTimeout(() => {
    _timedOut = true;
    cancelProcess(taskId);
    addExecutionLog({
      task_id:  taskId,
      cli,
      command:  "[TIMEOUT]",
      exit_code: -2,
      output:   `⏰ 任務逾時（超過 ${Math.round(timeoutMs / 60000)} 分鐘）`,
    });
    // Do NOT call onComplete here — wait for the close event so we have the
    // full output and can still run validation on any files written before kill.
  }, timeoutMs) : null;

  proc.stdout.on("data", (chunk: Buffer) => {
    output += chunk.toString();
    const now = Date.now();
    // Add progress log at most every 20 seconds so TaskDetail polling sees live activity
    if (now - lastProgressAt > 20_000) {
      lastProgressAt = now;
      addExecutionLog({
        task_id:  taskId,
        cli,
        command:  "[PROGRESS]",
        exit_code: undefined,
        output:   `⏳ 執行中... (${Math.round((now - startTime) / 1000)} 秒)`,
      });
    }
  });

  proc.stderr.on("data", (chunk: Buffer) => {
    errorOutput += chunk.toString();
  });

  proc.on("close", (code) => {
    if (timer) clearTimeout(timer);
    // Always release project lock regardless of how the process ended
    cleanupProcess(taskId);

    // Use -2 when the process was killed by our timeout timer, otherwise use
    // the real exit code.  This prevents exit 143 (SIGTERM) from being
    // treated as a generic FAILED after a timeout-triggered kill.
    const exitCode = _timedOut ? -2 : (code ?? 1);

    const combined = output + (errorOutput ? `\nSTDERR:\n${errorOutput}` : "");
    const maskedOutput = maskSensitiveOutput(combined);

    addExecutionLog({
      task_id:  taskId,
      cli,
      command:  `${cli} ${args.join(" ")}`,
      exit_code: code ?? 1,  // log actual OS exit code for diagnostics
      output:   maskedOutput.slice(0, 8192),
    });

    options.onComplete?.(exitCode, maskedOutput);
  });

  proc.on("error", (err) => {
    if (timer) clearTimeout(timer);
    cleanupProcess(taskId);

    const msg = `CLI 啟動失敗: ${err.message}`;
    addExecutionLog({
      task_id:  taskId,
      cli,
      command:  `${cli} ${args.join(" ")}`,
      exit_code: -1,
      output:   msg,
    });
    options.onComplete?.(-1, msg);
  });
}

const SENSITIVE_PATTERNS = [
  /sk-[a-zA-Z0-9]{20,}/g,
  /Bearer\s+[A-Za-z0-9\-._~+/]+=*/g,
  /eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/g,
  /ghp_[a-zA-Z0-9]{36}/g,
];

// Strip ANSI escape codes so output is clean JSON-safe text
function stripAnsi(str: string): string {
  return str.replace(/\x1b\[[0-9;]*[mGKHF]/g, "").replace(/\x1b\[[?][0-9;]*[hl]/g, "");
}

export function maskSensitiveOutput(output: string): string {
  let masked = stripAnsi(output);
  for (const pattern of SENSITIVE_PATTERNS) {
    masked = masked.replace(pattern, "[REDACTED]");
  }
  return masked;
}
