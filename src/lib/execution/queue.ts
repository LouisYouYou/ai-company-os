import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import type { TaskStatus, TaskMode, AttachmentRef } from "@/lib/parsers/schemas";
import type { TaskResult } from "./validator";

const DB_DIR = path.join(process.cwd(), ".ai-company");
const DB_PATH = path.join(DB_DIR, "tasks.db");

export interface Task {
  id: string;
  title: string;
  description?: string;
  project_id?: string;
  department?: string;
  agent_id?: string;
  skill_id?: string;
  mode: TaskMode;
  require_codex_review: boolean;
  status: TaskStatus;
  approval_required: boolean;
  approved_by?: string;
  approved_at?: string;
  created_at: string;
  updated_at: string;
  started_at?: string;
  completed_at?: string;
  execution_result?: string;  // JSON-serialized TaskResult
  ai_engine?: string;         // AiEngine: AUTO | CLAUDE | CODEX | OLLAMA
  ollama_model?: string;      // specific Ollama model override
  local_only?: boolean;       // forbid cloud fallback
  attachments?: AttachmentRef[]; // attached files for context injection
}

export type { TaskResult } from "./validator";

export interface ExecutionLog {
  id: string;
  task_id: string;
  cli: "claude" | "codex" | "ollama";
  command: string;
  exit_code?: number;
  output?: string;
  created_at: string;
}

// Valid state transitions (backend-enforced state machine)
export const VALID_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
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

export function isValidTransition(from: TaskStatus, to: TaskStatus): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

let _db: Database.Database | null = null;

function getDb(): Database.Database {
  if (_db) return _db;
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
  _db = new Database(DB_PATH);
  _db.pragma("journal_mode = WAL");
  _db.pragma("foreign_keys = ON");
  initSchema(_db);
  return _db;
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      project_id TEXT,
      department TEXT,
      agent_id TEXT,
      skill_id TEXT,
      mode TEXT DEFAULT 'readonly',
      require_codex_review INTEGER DEFAULT 0,
      status TEXT DEFAULT 'DRAFT',
      approval_required INTEGER DEFAULT 0,
      approved_by TEXT,
      approved_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      started_at TEXT,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS execution_logs (
      id TEXT PRIMARY KEY,
      task_id TEXT REFERENCES tasks(id),
      cli TEXT NOT NULL,
      command TEXT NOT NULL,
      exit_code INTEGER,
      output TEXT,
      created_at TEXT NOT NULL
    );
  `);

  const migrations = [
    `ALTER TABLE tasks ADD COLUMN execution_result TEXT`,
    `ALTER TABLE tasks ADD COLUMN ai_engine TEXT DEFAULT 'AUTO'`,
    `ALTER TABLE tasks ADD COLUMN ollama_model TEXT`,
    `ALTER TABLE tasks ADD COLUMN local_only INTEGER DEFAULT 0`,
    `ALTER TABLE tasks ADD COLUMN attachments TEXT DEFAULT '[]'`,
  ];
  for (const sql of migrations) {
    try { db.exec(sql); } catch { /* column already exists */ }
  }
}

function newId(prefix: string): string {
  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  const ms = Date.now().toString().slice(-6);
  const rnd = Math.random().toString(36).slice(2, 6);
  return `${prefix}-${date}-${ms}-${rnd}`;
}

export function createTask(data: Omit<Task, "id" | "created_at" | "updated_at">): Task {
  const db = getDb();
  const id = newId("TASK");
  const now = new Date().toISOString();
  const task: Task = {
    ...data,
    id,
    created_at: now,
    updated_at: now,
    approval_required: data.mode === "modify" ? true : false,
    status: data.mode === "modify" ? "PENDING_APPROVAL" : "DRAFT",
  };

  db.prepare(`
    INSERT INTO tasks (id, title, description, project_id, department, agent_id, skill_id, mode, require_codex_review, status, approval_required, approved_by, approved_at, created_at, updated_at, started_at, completed_at, ai_engine, ollama_model, local_only, attachments)
    VALUES (@id, @title, @description, @project_id, @department, @agent_id, @skill_id, @mode, @require_codex_review, @status, @approval_required, @approved_by, @approved_at, @created_at, @updated_at, @started_at, @completed_at, @ai_engine, @ollama_model, @local_only, @attachments)
  `).run({
    ...task,
    require_codex_review: task.require_codex_review ? 1 : 0,
    approval_required: task.approval_required ? 1 : 0,
    local_only: task.local_only ? 1 : 0,
    description: task.description ?? null,
    project_id: task.project_id ?? null,
    department: task.department ?? null,
    agent_id: task.agent_id ?? null,
    skill_id: task.skill_id ?? null,
    approved_by: task.approved_by ?? null,
    approved_at: task.approved_at ?? null,
    started_at: task.started_at ?? null,
    completed_at: task.completed_at ?? null,
    ai_engine: task.ai_engine ?? "AUTO",
    ollama_model: task.ollama_model ?? null,
    attachments: JSON.stringify(task.attachments ?? []),
  });

  return task;
}

export function getTasks(limit = 50): Task[] {
  const db = getDb();
  const rows = db.prepare(`SELECT * FROM tasks ORDER BY created_at DESC LIMIT ?`).all(limit) as Record<string, unknown>[];
  return rows.map(rowToTask);
}

export function getTaskById(id: string): Task | null {
  const db = getDb();
  const row = db.prepare(`SELECT * FROM tasks WHERE id = ?`).get(id) as Record<string, unknown> | undefined;
  if (!row) return null;
  return rowToTask(row);
}

// Fixed: use all named params (was mixing ? and @name which is invalid in better-sqlite3)
export function updateTaskStatus(
  id: string,
  status: TaskStatus,
  extras: Partial<Pick<Task, "approved_by" | "approved_at" | "started_at" | "completed_at">> = {}
): void {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE tasks SET
      status      = @status,
      updated_at  = @now,
      approved_by  = COALESCE(@approved_by,  approved_by),
      approved_at  = COALESCE(@approved_at,  approved_at),
      started_at   = COALESCE(@started_at,   started_at),
      completed_at = COALESCE(@completed_at, completed_at)
    WHERE id = @id
  `).run({
    status,
    now,
    approved_by:  extras.approved_by  ?? null,
    approved_at:  extras.approved_at  ?? null,
    started_at:   extras.started_at   ?? null,
    completed_at: extras.completed_at ?? null,
    id,
  });
}

export function updateTaskResult(id: string, result: TaskResult): void {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE tasks SET execution_result = @result, updated_at = @now WHERE id = @id
  `).run({ result: JSON.stringify(result), now, id });
}

export function addExecutionLog(log: Omit<ExecutionLog, "id" | "created_at">): void {
  const db = getDb();
  const id = newId("LOG");
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO execution_logs (id, task_id, cli, command, exit_code, output, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, log.task_id, log.cli, log.command, log.exit_code ?? null, log.output ?? null, now);
}

export function getExecutionLogs(taskId: string): ExecutionLog[] {
  const db = getDb();
  return db.prepare(`SELECT * FROM execution_logs WHERE task_id = ? ORDER BY created_at ASC`).all(taskId) as ExecutionLog[];
}

export function getTaskStats() {
  const db = getDb();
  const rows = db.prepare(`
    SELECT status, COUNT(*) as count FROM tasks GROUP BY status
  `).all() as { status: string; count: number }[];

  return rows.reduce((acc, r) => {
    acc[r.status] = r.count;
    return acc;
  }, {} as Record<string, number>);
}

function rowToTask(row: Record<string, unknown>): Task {
  let attachments: AttachmentRef[] = [];
  if (typeof row.attachments === "string") {
    try { attachments = JSON.parse(row.attachments); } catch { attachments = []; }
  }
  return {
    ...row,
    require_codex_review: row.require_codex_review === 1,
    approval_required: row.approval_required === 1,
    local_only: row.local_only === 1,
    attachments,
  } as Task;
}
