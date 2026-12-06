import fs from "fs";

import { PATHS } from "@/lib/config";

export interface SkillInfo {
  id: string;
  name: string;
  trigger: string;
  purpose: string;
  category: string;
}

function categorizeSkill(id: string): string {
  if (id.startsWith("company-")) return "公司營運";
  if (id.startsWith("gitnexus-")) return "GitNexus";
  if (id.startsWith("impeccable")) return "設計品質";
  if (id.includes("code-review") || id.includes("test-") || id.includes("debug")) return "品質保證";
  if (id.includes("ai-") || id.includes("ollama")) return "AI/ML";
  return "開發工具";
}

const SKILL_META: Record<string, { purpose: string }> = {
  "company-run": { purpose: "任務派工總指揮，自動偵測專案並路由至適當 Agent" },
  "company-audit": { purpose: "多部門全面稽核，產出安全與品質報告" },
  "company-security": { purpose: "OWASP Top 10 安全掃描與漏洞報告" },
  "company-review": { purpose: "Claude Code + Codex 雙引擎程式碼審查" },
  "company-status": { purpose: "顯示當前公司與專案狀態總覽" },
  "company-deliver": { purpose: "建立交付文件、驗收報告" },
  "company-init": { purpose: "新專案初始化 AI Company 結構" },
  "company-client": { purpose: "客戶資料管理與商機追蹤" },
  "company-research": { purpose: "市場調查、競品分析、SEO 研究" },
  "company-proposal": { purpose: "商業提案書撰寫與架構設計" },
  "company-quote": { purpose: "報價單建立與費用估算（TWD）" },
  "company-kickoff": { purpose: "專案啟動會議與 Scope 文件" },
  "company-maintenance": { purpose: "月度維護、安全更新與報告" },
  "company-dashboard": { purpose: "終端機版營運儀表板（本 Web Dashboard 的前身）" },
};

export function getAllSkills(): SkillInfo[] {
  const dir = PATHS.claudeSkillsDir;
  if (!fs.existsSync(dir)) return [];

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  return entries
    .filter((e) => e.isDirectory())
    .map((e) => {
      const id = e.name;
      const meta = SKILL_META[id];
      return {
        id,
        name: id.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        trigger: `/${id}`,
        purpose: meta?.purpose || "技能說明未記錄",
        category: categorizeSkill(id),
      };
    });
}

export function getSkillStats() {
  const skills = getAllSkills();
  const byCategory = skills.reduce(
    (acc, s) => {
      acc[s.category] = (acc[s.category] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );
  return { total: skills.length, byCategory };
}
