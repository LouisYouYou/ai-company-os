import fs from "fs";
import path from "path";
import { PATHS } from "@/lib/config";
import { parseMarkdownString } from "@/lib/parsers/markdown";
import { parseTomlFile } from "@/lib/parsers/toml";
import { AgentFrontMatterSchema, type AgentFrontMatter } from "@/lib/parsers/schemas";

export type AgentSource = "claude" | "codex";
export type AgentStatus = "installed" | "unverified" | "unavailable";

export interface AgentInfo {
  id: string;
  filename: string;
  name: string;
  description: string;
  color?: string;
  emoji?: string;
  vibe?: string;
  category: string;
  source: AgentSource;
  status: AgentStatus;
}

function categorizeAgent(filename: string): string {
  if (filename.startsWith("engineering-")) return "技術工程部";
  if (filename.startsWith("design-")) return "設計體驗部";
  if (filename.startsWith("marketing-")) return "行銷推廣部";
  if (filename.startsWith("project-management-") || filename.startsWith("project-manager-")) return "專案管理部";
  if (filename.startsWith("testing-")) return "品質保證部";
  if (filename.startsWith("impeccable-")) return "設計體驗部";
  if (filename.startsWith("agents-orchestrator")) return "指揮層";
  return "其他";
}

export function getClaudeAgents(): AgentInfo[] {
  const dir = PATHS.claudeAgentsDir;
  if (!fs.existsSync(dir)) return [];

  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".md"));
  return files.map((filename) => {
    const filePath = path.join(dir, filename);
    const id = filename.replace(".md", "");
    try {
      const raw = fs.readFileSync(filePath, "utf-8");
      const { data } = parseMarkdownString(raw);
      const parsed = AgentFrontMatterSchema.safeParse(data);
      const fm: Partial<AgentFrontMatter> = parsed.success ? parsed.data : {};
      return {
        id,
        filename,
        name: fm.name || id.replace(/^(engineering-|design-|marketing-|project-management-|testing-|impeccable-)/, "").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        description: fm.description || "Claude Code Agent",
        color: fm.color,
        emoji: fm.emoji,
        vibe: fm.vibe,
        category: categorizeAgent(filename),
        source: "claude" as AgentSource,
        status: "installed" as AgentStatus,
      };
    } catch {
      return {
        id,
        filename,
        name: id,
        description: "Agent 資料讀取失敗",
        category: categorizeAgent(filename),
        source: "claude" as AgentSource,
        status: "unavailable" as AgentStatus,
      };
    }
  });
}

export function getCodexAgents(): AgentInfo[] {
  const dir = PATHS.codexAgentsDir;
  if (!fs.existsSync(dir)) return [];

  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".toml"));
  return files.map((filename) => {
    const filePath = path.join(dir, filename);
    const id = filename.replace(".toml", "");
    try {
      const { data } = parseTomlFile<{ name?: string; description?: string }>(filePath);
      return {
        id,
        filename,
        name: (data.name as string) || id,
        description: (data.description as string) || "Codex Agent",
        category: categorizeAgent(filename),
        source: "codex" as AgentSource,
        status: "installed" as AgentStatus,
      };
    } catch {
      return {
        id,
        filename,
        name: id,
        description: "Agent 資料讀取失敗",
        category: categorizeAgent(filename),
        source: "codex" as AgentSource,
        status: "unavailable" as AgentStatus,
      };
    }
  });
}

export function getAllAgents(): AgentInfo[] {
  return [...getClaudeAgents(), ...getCodexAgents()];
}

export function getAgentStats() {
  const agents = getAllAgents();
  const byStatus = agents.reduce(
    (acc, a) => {
      acc[a.status] = (acc[a.status] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );
  const byCategory = agents.reduce(
    (acc, a) => {
      acc[a.category] = (acc[a.category] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );
  return {
    total: agents.length,
    byStatus,
    byCategory,
    claudeCount: agents.filter((a) => a.source === "claude").length,
    codexCount: agents.filter((a) => a.source === "codex").length,
  };
}
