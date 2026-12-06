import fs from "fs";
import { PATHS } from "@/lib/config";

export interface Department {
  id: string;
  name: string;
  core_responsibilities: string;
  applicable_projects: string;
}

export interface CompanyInfo {
  name: string;
  code: string;
  primary_tool: string;
  review_tool: string;
  build_date: string;
  departments: Department[];
  total_agents: number;
  total_skills: number;
}

const DEPARTMENTS: Department[] = [
  { id: "01", name: "技術工程部", core_responsibilities: "程式碼品質、架構決策、API 設計", applicable_projects: "所有" },
  { id: "02", name: "設計體驗部", core_responsibilities: "視覺一致性、UX 流程、Design Token", applicable_projects: "Web / Mobile" },
  { id: "03", name: "行銷推廣部", core_responsibilities: "SEO、內容策略、社群媒體", applicable_projects: "Web / 商業" },
  { id: "04", name: "品質保證部", core_responsibilities: "測試策略、QA 驗證、問題回報", applicable_projects: "所有" },
  { id: "05", name: "安全合規部", core_responsibilities: "資安審查、漏洞掃描、OWASP 合規", applicable_projects: "所有" },
  { id: "06", name: "產品規劃部", core_responsibilities: "Sprint 規劃、功能排序、需求分析", applicable_projects: "所有" },
  { id: "07", name: "專案管理部", core_responsibilities: "任務協調、跨部門溝通、里程碑", applicable_projects: "所有" },
  { id: "08", name: "AI/ML 研究部", core_responsibilities: "AI 功能開發、Prompt 優化、RAG", applicable_projects: "AI 專案" },
  { id: "09", name: "DevOps 自動化部", core_responsibilities: "CI/CD、部署設定、監控", applicable_projects: "所有" },
  { id: "10", name: "業務提案部", core_responsibilities: "客戶提案、商業計畫、ROI 分析", applicable_projects: "商業專案" },
  { id: "11", name: "工控自動化部", core_responsibilities: "PLC 程式設計、HMI、SCADA、設備整合", applicable_projects: "工業自動化" },
];

export function getCompanyInfo(): CompanyInfo {
  const agentCount = countFiles(PATHS.claudeAgentsDir, ".md") + countFiles(PATHS.codexAgentsDir, ".toml");
  const skillCount = countDirs(PATHS.claudeSkillsDir);

  return {
    name: "Louis You AI Company",
    code: "louis-ai-co",
    primary_tool: "Claude Code (claude-sonnet-4-6)",
    review_tool: "Codex CLI 0.169.0",
    build_date: "2026-12-04",
    departments: DEPARTMENTS,
    total_agents: agentCount,
    total_skills: skillCount,
  };
}

function countFiles(dir: string, ext: string): number {
  try {
    if (!fs.existsSync(dir)) return 0;
    return fs.readdirSync(dir).filter((f) => f.endsWith(ext)).length;
  } catch {
    return 0;
  }
}

function countDirs(dir: string): number {
  try {
    if (!fs.existsSync(dir)) return 0;
    return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).length;
  } catch {
    return 0;
  }
}

export function getDepartments(): Department[] {
  return DEPARTMENTS;
}

export function getDepartmentAgents(): Record<string, string[]> {
  return {
    "技術工程部": [
      "Frontend Developer", "Backend Architect", "Software Architect", "AI Engineer",
      "DevOps Automator", "Data Engineer", "Prompt Engineer", "Rapid Prototyper",
      "SRE", "Code Reviewer", "Mobile App Builder", "Database Optimizer",
      "Platform Engineer", "Technical Writer", "Internationalization Engineer",
    ],
    "設計體驗部": ["UI Designer", "UX Researcher", "Section 508 Specialist"],
    "行銷推廣部": ["SEO Specialist", "Content Creator", "Growth Hacker", "Instagram Curator", "TikTok Strategist", "App Store Optimizer"],
    "品質保證部": ["Reality Checker", "API Tester", "Evidence Collector"],
    "安全合規部": ["AppSec Engineer", "Privacy Engineer", "Identity & Access Engineer"],
    "產品規劃部": ["Sprint Prioritizer", "Experiment Tracker"],
    "專案管理部": ["Studio Producer", "Senior Project Manager", "Project Shepherd", "Meeting Notes Specialist"],
    "AI/ML 研究部": ["AI Engineer", "Prompt Engineer", "RAG Pipeline Engineer", "LLM Post-Training Engineer"],
    "DevOps 自動化部": ["DevOps Automator", "FinOps Engineer", "Incident Response Commander", "SRE"],
    "業務提案部": ["Studio Producer", "Technical Writer", "Growth Hacker"],
    "工控自動化部": ["Minimal Change Engineer", "Technical Writer", "Backend Architect"],
  };
}

export function getQualityGateSummary(): { gates: string[]; last_acceptance: string } {
  return {
    gates: [
      "Gate 1 — TypeScript / ESLint 靜態分析",
      "Gate 2 — Claude Code 審查（Code Reviewer）",
      "Gate 3 — Codex CLI 獨立審查",
      "Gate 4 — CEO 核准",
    ],
    last_acceptance: "Phase 6 — 2026-12-04 ✅ PASS",
  };
}
