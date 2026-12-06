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

// Background (non-blocking) execution — for long-running tasks up to 5 minutes
export function startCliBackground(
  cli: CliName,
  args: string[],
  taskId: string,
  options: BackgroundOptions = {}
): void {
  const cliPath = CLI_PATHS[cli];
  const timeoutMs = options.timeoutMs ?? 300_000;
  const startTime = Date.now();

  let output = "";
  let errorOutput = "";
  let lastProgressAt = Date.now();

  const proc = spawn(/*turbopackIgnore: true*/ cliPath, args, {
    env:   { ...process.env },
    cwd:   options.cwd,
    shell: false,
  });

  registerProcess(taskId, proc);

  const timer = setTimeout(() => {
    cancelProcess(taskId);
    addExecutionLog({
      task_id:  taskId,
      cli,
      command:  "[TIMEOUT]",
      exit_code: -2,
      output:   `⏰ 任務逾時（超過 ${Math.round(timeoutMs / 60000)} 分鐘）`,
    });
    options.onComplete?.(-2, "任務執行逾時");
  }, timeoutMs);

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
    clearTimeout(timer);
    cleanupProcess(taskId);

    const exitCode = code ?? 1;
    const combined = output + (errorOutput ? `\nSTDERR:\n${errorOutput}` : "");
    const maskedOutput = maskSensitiveOutput(combined);

    addExecutionLog({
      task_id:  taskId,
      cli,
      command:  `${cli} ${args.join(" ")}`,
      exit_code: exitCode,
      output:   maskedOutput.slice(0, 8192),
    });

    options.onComplete?.(exitCode, maskedOutput);
  });

  proc.on("error", (err) => {
    clearTimeout(timer);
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
  // eslint-disable-next-line no-control-regex
  return str.replace(/\x1b\[[0-9;]*[mGKHF]/g, "").replace(/\x1b\[[?][0-9;]*[hl]/g, "");
}

export function maskSensitiveOutput(output: string): string {
  let masked = stripAnsi(output);
  for (const pattern of SENSITIVE_PATTERNS) {
    masked = masked.replace(pattern, "[REDACTED]");
  }
  return masked;
}
