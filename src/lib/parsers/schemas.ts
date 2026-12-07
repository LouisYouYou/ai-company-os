import { z } from "zod";

// ---- Client schemas ----

export const BantSchema = z.object({
  budget: z.number().min(1).max(5).optional(),
  authority: z.number().min(1).max(5).optional(),
  need: z.number().min(1).max(5).optional(),
  timeline: z.number().min(1).max(5).optional(),
  total: z.number().optional(),
});

export const FinanceSchema = z.object({
  setup_fee: z.number().optional(),
  monthly_fee: z.number().optional(),
  total_paid: z.number().optional(),
  next_invoice_date: z.string().nullable().optional(),
});

export const TimestampsSchema = z.object({
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export const ClientFrontMatterSchema = z.object({
  client_id: z.string(),
  company_name: z.string(),
  business_type: z.string().optional(),
  company_size: z.string().optional(),
  lead_status: z.string().optional().default("NEW"),
  project_stage: z.string().optional(),
  bant: BantSchema.optional(),
  finance: FinanceSchema.optional(),
  timestamps: TimestampsSchema.optional(),
  primary_contact: z.record(z.string(), z.unknown()).optional(),
  active_project_id: z.string().nullable().optional(),
  is_demo: z.boolean().optional().default(false),
});

export type ClientFrontMatter = z.infer<typeof ClientFrontMatterSchema>;

// ---- Agent schemas ----

export const AgentFrontMatterSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
  color: z.string().optional(),
  emoji: z.string().optional(),
  vibe: z.string().optional(),
});

export type AgentFrontMatter = z.infer<typeof AgentFrontMatterSchema>;

// ---- Quotation schemas ----

export const QuotationFrontMatterSchema = z.object({
  quote_id: z.string().optional(),
  client_id: z.string().optional(),
  version: z.string().optional(),
  status: z.string().optional().default("draft"),
  currency: z.string().optional().default("TWD"),
  total_setup: z.number().optional(),
  total_monthly: z.number().optional(),
  created_date: z.string().optional(),
  valid_until: z.string().optional(),
  ceo_approved: z.boolean().optional().default(false),
  is_demo: z.boolean().optional().default(false),
});

export type QuotationFrontMatter = z.infer<typeof QuotationFrontMatterSchema>;

// ---- Project schemas ----

export const ProjectRegistryEntrySchema = z.object({
  project_id: z.string(),
  path: z.string(),
  type: z.string(),
  ai_company_phase: z.union([z.number(), z.string()]).optional(),
  security_level: z.string().optional(),
  status: z.string().optional(),
});

export type ProjectRegistryEntry = z.infer<typeof ProjectRegistryEntrySchema>;

// ---- Task schemas ----

export const TaskModeSchema = z.enum(["readonly", "analysis", "modify"]);
export const TaskStatusSchema = z.enum([
  "DRAFT",
  "PENDING_APPROVAL",
  "QUEUED",
  "RUNNING",
  "REVIEWING",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
  "BLOCKED",
  "TIMED_OUT",
]);

export const AiEngineSchema = z.enum(["AUTO", "CLAUDE", "CODEX", "OLLAMA"]);

export const AttachmentRefSchema = z.object({
  id: z.string(),
  name: z.string(),
  size: z.number(),
  mimeType: z.string().optional(),
});

export const CreateTaskSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().optional(),
  project_id: z.string().optional(),
  department: z.string().optional(),
  agent_id: z.string().optional(),
  skill_id: z.string().optional(),
  mode: TaskModeSchema.default("readonly"),
  require_codex_review: z.boolean().default(false),
  ai_engine: AiEngineSchema.default("AUTO"),
  ollama_model: z.string().optional(),
  local_only: z.boolean().default(false),
  attachments: z.array(AttachmentRefSchema).max(20).default([]),
});

export type AttachmentRef = z.infer<typeof AttachmentRefSchema>;

export type AiEngine = z.infer<typeof AiEngineSchema>;
export type CreateTask = z.infer<typeof CreateTaskSchema>;
export type TaskStatus = z.infer<typeof TaskStatusSchema>;
export type TaskMode = z.infer<typeof TaskModeSchema>;
