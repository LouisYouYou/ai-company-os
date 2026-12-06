import type { ChildProcess } from "child_process";

// Module-level singleton — safe for single-process Next.js local server
const _procs = new Map<string, ChildProcess>();

// Per-project mutex: maps projectCwd → taskId currently holding the lock
// Prevents concurrent tasks on the same project from corrupting validator snapshots
const _projectLocks = new Map<string, string>();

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
  // Release any project lock held by this task
  for (const [cwd, tid] of _projectLocks) {
    if (tid === taskId) {
      _projectLocks.delete(cwd);
      break;
    }
  }
}

/** Acquire exclusive lock for a project directory. Returns false if already locked. */
export function acquireProjectLock(cwd: string, taskId: string): boolean {
  if (_projectLocks.has(cwd)) return false;
  _projectLocks.set(cwd, taskId);
  return true;
}

/** Returns the taskId currently holding the lock, or null. */
export function getProjectLockHolder(cwd: string): string | null {
  return _projectLocks.get(cwd) ?? null;
}
