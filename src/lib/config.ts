import path from "path";

const HOME = process.env.HOME || "/Users/louis";

export const PATHS = {
  companyDir: process.env.COMPANY_DIR || path.join(HOME, ".ai-company"),
  claudeAgentsDir: process.env.CLAUDE_AGENTS_DIR || path.join(HOME, ".claude", "agents"),
  claudeSkillsDir: process.env.CLAUDE_SKILLS_DIR || path.join(HOME, ".claude", "skills"),
  claudeSettings: process.env.CLAUDE_SETTINGS || path.join(HOME, ".claude", "settings.json"),
  codexAgentsDir: process.env.CODEX_AGENTS_DIR || path.join(HOME, ".codex", "agents"),
} as const;

export function businessPath(...parts: string[]) {
  return path.join(PATHS.companyDir, "business", ...parts);
}

export function projectsPath(...parts: string[]) {
  return path.join(PATHS.companyDir, "projects", ...parts);
}
