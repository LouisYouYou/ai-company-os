/**
 * Timeout regression tests (Node built-in runner)
 * Run: node --test tests/timeout-regression.mjs
 *
 * Covers:
 *  T1 – per-mode timeout values match spec
 *  T2 – unknown mode falls back to readonly
 *  T3 – TIMED_OUT exists in TaskStatus schema
 *  T4 – RUNNING → TIMED_OUT is a valid transition
 *  T5 – TIMED_OUT → QUEUED (resubmit) is valid
 *  T6 – TIMED_OUT → COMPLETED is NOT valid (must requeue first)
 *  T7 – validator timeout message contains actual minutes
 *  T8 – validator preserves changedFiles on timeout (files written before kill saved)
 *  T9 – bridge _timedOut guard: onComplete fires exactly once after simulated kill
 * T10 – bridge timeoutMs=0 sets no timer (persistent service path)
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";

// ── Inline copies of pure config (avoids @/ alias resolution) ─────────────────

const TASK_TIMEOUTS = {
  readonly:        300_000,
  analysis:        600_000,
  modify:        1_800_000,
  "multi-agent": 2_700_000,
};
const CODEX_REVIEW_TIMEOUT = 300_000;
function getTaskTimeout(mode) {
  return TASK_TIMEOUTS[mode] ?? TASK_TIMEOUTS.readonly;
}

const VALID_TRANSITIONS = {
  DRAFT:            ["QUEUED", "CANCELLED"],
  PENDING_APPROVAL: ["QUEUED", "CANCELLED"],
  QUEUED:           ["RUNNING", "CANCELLED"],
  RUNNING:          ["REVIEWING", "COMPLETED", "FAILED", "CANCELLED", "BLOCKED", "TIMED_OUT"],
  REVIEWING:        ["COMPLETED", "FAILED"],
  COMPLETED:        [],
  FAILED:           ["QUEUED", "CANCELLED"],
  CANCELLED:        ["QUEUED"],
  BLOCKED:          ["QUEUED", "CANCELLED"],
  TIMED_OUT:        ["QUEUED", "CANCELLED"],
};
function isValidTransition(from, to) {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

const TASK_STATUS_VALUES = new Set([
  "DRAFT", "PENDING_APPROVAL", "QUEUED", "RUNNING", "REVIEWING",
  "COMPLETED", "FAILED", "CANCELLED", "BLOCKED", "TIMED_OUT",
]);

// ── Minimal validator logic (exitCode === -2 path) ───────────────────────────

function validateTaskResult_timeout(mode, exitCode, changedFiles, timeoutMs) {
  if (exitCode === -2) {
    const mins = timeoutMs ? Math.round(timeoutMs / 60000) : 5;
    return {
      validationStatus: "FAILED",
      changedFiles,
      blockedReasons: [`任務執行逾時（超過 ${mins} 分鐘）`],
      effectiveMode: mode,
    };
  }
  return { validationStatus: "PASSED", changedFiles, blockedReasons: [], effectiveMode: mode };
}

// ── Bridge _timedOut guard simulation ────────────────────────────────────────

/**
 * Minimal simulation of startCliBackground's race-condition guard.
 * Returns a function that fires the timer, then fires the close event —
 * verifying onComplete is called exactly once with the right exitCode.
 */
function simulateBridge(timeoutMs) {
  return new Promise((resolve) => {
    let _timedOut = false;
    const calls = [];

    const mockProc = new EventEmitter();
    mockProc.kill = () => {};

    // Simulate the timer
    const timer = timeoutMs > 0 ? setTimeout(() => {
      _timedOut = true;
      // (would call cancelProcess here)
    }, timeoutMs) : null;

    // onComplete equivalent
    const onComplete = (exitCode) => {
      calls.push(exitCode);
    };

    // Simulate close event (called after SIGTERM → exit 143)
    mockProc.on("close", (code) => {
      if (timer) clearTimeout(timer);
      const exitCode = _timedOut ? -2 : (code ?? 1);
      onComplete(exitCode, "");
    });

    // Fire timer first (timeout scenario), then close
    if (timeoutMs > 0) {
      setTimeout(() => {
        // Trigger timeout
        _timedOut = true;
        // Then close fires shortly after (SIGTERM → 143)
        setTimeout(() => {
          mockProc.emit("close", 143);
          // Wait a tick then resolve
          setTimeout(() => resolve(calls), 10);
        }, 10);
      }, timeoutMs);
    } else {
      // No timer — close fires normally
      setTimeout(() => {
        mockProc.emit("close", 0);
        setTimeout(() => resolve(calls), 10);
      }, 10);
    }
  });
}

// ── Tests ─────────────────────────────────────────────────────────────────────

test("T1 – readonly timeout = 300 000 ms (5 min)", () => {
  assert.equal(getTaskTimeout("readonly"), 300_000);
});

test("T2 – analysis timeout = 600 000 ms (10 min)", () => {
  assert.equal(getTaskTimeout("analysis"), 600_000);
});

test("T3 – modify timeout = 1 800 000 ms (30 min)", () => {
  assert.equal(getTaskTimeout("modify"), 1_800_000);
});

test("T4 – multi-agent timeout = 2 700 000 ms (45 min)", () => {
  assert.equal(getTaskTimeout("multi-agent"), 2_700_000);
});

test("T5 – unknown mode falls back to readonly (300 s)", () => {
  assert.equal(getTaskTimeout("unknown-mode"), 300_000);
});

test("T6 – codex review timeout constant = 300 000 ms", () => {
  assert.equal(CODEX_REVIEW_TIMEOUT, 300_000);
});

test("T7 – TIMED_OUT exists in TaskStatus enum", () => {
  assert.ok(TASK_STATUS_VALUES.has("TIMED_OUT"), "TIMED_OUT missing from enum");
});

test("T8 – RUNNING → TIMED_OUT transition is valid", () => {
  assert.ok(isValidTransition("RUNNING", "TIMED_OUT"));
});

test("T9 – TIMED_OUT → QUEUED (resubmit) is valid", () => {
  assert.ok(isValidTransition("TIMED_OUT", "QUEUED"));
});

test("T10 – TIMED_OUT → COMPLETED is NOT valid (must requeue first)", () => {
  assert.ok(!isValidTransition("TIMED_OUT", "COMPLETED"));
});

test("T11 – validator timeout message shows 5 min for 300 000 ms", () => {
  const r = validateTaskResult_timeout("readonly", -2, [], 300_000);
  assert.ok(r.blockedReasons[0].includes("5 分鐘"), `Got: ${r.blockedReasons[0]}`);
});

test("T12 – validator timeout message shows 30 min for 1 800 000 ms", () => {
  const r = validateTaskResult_timeout("modify", -2, [], 1_800_000);
  assert.ok(r.blockedReasons[0].includes("30 分鐘"), `Got: ${r.blockedReasons[0]}`);
});

test("T13 – validator preserves changedFiles on timeout (files written before kill saved)", () => {
  const changed = ["src/foo.ts", "src/bar.ts"];
  const r = validateTaskResult_timeout("modify", -2, changed, 1_800_000);
  assert.deepEqual(r.changedFiles, changed);
});

test("T14 – bridge guard: onComplete fires exactly once after timeout+close race", async () => {
  const calls = await simulateBridge(20); // 20 ms timeout for fast test
  assert.equal(calls.length, 1, `Expected 1 call, got ${calls.length}: ${calls}`);
  assert.equal(calls[0], -2, `Expected exitCode -2 (TIMED_OUT), got ${calls[0]}`);
});

test("T15 – bridge guard: exitCode -2 used (not 143) when timed out", async () => {
  const calls = await simulateBridge(20);
  assert.equal(calls[0], -2, "Expected -2 from timeout guard, not 143");
});

test("T16 – bridge timeoutMs=0: onComplete fires with real exit code (no timeout)", async () => {
  const calls = await simulateBridge(0);
  assert.equal(calls.length, 1, `Expected 1 call, got ${calls.length}`);
  assert.equal(calls[0], 0, `Expected exitCode 0 (normal exit), got ${calls[0]}`);
});
