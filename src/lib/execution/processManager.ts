import type { ChildProcess } from "child_process";

// Module-level singleton — safe for single-process Next.js local server
const _procs = new Map<string, ChildProcess>();

export function registerProcess(taskId: string, proc: ChildProcess): void {
  _procs.set(taskId, proc);
}

export function cancelProcess(taskId: string): boolean {
  const proc = _procs.get(taskId);
  if (!proc) return false;
  try { proc.kill("SIGTERM"); } catch {}
  _procs.delete(taskId);
  return true;
}

export function isProcessRunning(taskId: string): boolean {
  return _procs.has(taskId);
}

export function cleanupProcess(taskId: string): void {
  _procs.delete(taskId);
}
