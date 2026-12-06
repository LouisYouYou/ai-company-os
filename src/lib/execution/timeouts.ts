/**
 * Centralized timeout configuration for all task modes.
 * Pass timeoutMs: 0 to startCliBackground for persistent services (e.g. MCP servers)
 * that must not be killed by a timeout — they are managed separately.
 */

export const TASK_TIMEOUTS: Record<string, number> = {
  readonly:      300_000,  // 5 min  — quick read-only analysis
  analysis:      600_000,  // 10 min — deeper analysis
  modify:      1_800_000,  // 30 min — file edits + validation
  "multi-agent": 2_700_000, // 45 min — coordinated multi-step work
};

/** Timeout for Codex CLI review pass (independent of task mode). */
export const CODEX_REVIEW_TIMEOUT = 300_000; // 5 min

/** Returns the per-mode timeout. Falls back to readonly (300 s) for unknown modes. */
export function getTaskTimeout(mode: string): number {
  return TASK_TIMEOUTS[mode] ?? TASK_TIMEOUTS.readonly;
}
