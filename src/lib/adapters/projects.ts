export interface RegisteredProject {
  id: string;
  path: string;
  type: string;
  tech_stack: string[];
  ai_company_phase: string | number;
  status: string;
  security_level: string;
  special_constraints: string[];
  departments_active: string[];
  active_security_issues?: string[];
}

// Parse PROJECT-REGISTRY.md statically (data is in table format, not YAML front matter)
export function getRegisteredProjects(): RegisteredProject[] {
  return [
    {
      id: "chweb",
      path: "/Users/louis/Desktop/chweb",
      type: "Web / Next.js",
      tech_stack: ["Next.js 16 App Router", "React 19", "Tailwind CSS v4", "Sanity v3", "Supabase", "Vercel", "next-intl v4"],
      ai_company_phase: 4,
      status: "進行中",
      security_level: "HIGH",
      special_constraints: [
        "保留所有未 commit 的首頁修改",
        "不修改正式資料庫（Supabase）",
        "不部署正式環境（Vercel）",
      ],
      departments_active: ["技術工程部", "設計體驗部", "行銷推廣部", "品質保證部", "安全合規部", "DevOps 自動化部"],
      active_security_issues: ["SEC-01 (P0)", "NEW-01 (P1)", "NEW-02 (P1)", "NEW-03 (P1)", "SEC-03~06 (P2)", "NEW-04~07 (P2)"],
    },
    {
      id: "ai-second-brain",
      path: "/Users/louis/AI-Second-Brain",
      type: "Knowledge Base / Obsidian",
      tech_stack: ["Obsidian", "Markdown", "Git"],
      ai_company_phase: "未初始化",
      status: "進行中",
      security_level: "MEDIUM",
      special_constraints: [
        "99-Private/ 目錄禁止讀取",
        "10-Raw/ 目錄禁止修改或刪除",
        "01-Inbox/ 目錄修改需 CEO 明確核准",
        "不上傳個人機密筆記至外部服務",
      ],
      departments_active: ["AI/ML 研究部", "專案管理部"],
    },
    {
      id: "ctalk",
      path: "/Users/louis/CTalk",
      type: "業務管理",
      tech_stack: ["Markdown", "Git"],
      ai_company_phase: "未初始化",
      status: "進行中",
      security_level: "HIGH",
      special_constraints: [
        "02_clients/ 客戶資料嚴格保密",
        "06_finance/ 財務資料不得跨專案共享",
        "不將客戶資料複製到 ~/.ai-company/knowledge/",
      ],
      departments_active: ["業務提案部", "專案管理部"],
    },
    {
      id: "qa-sandbox",
      path: "/tmp/qa-sandbox-ai-company-os",
      type: "QA Sandbox / TypeScript",
      tech_stack: ["TypeScript", "Node.js"],
      ai_company_phase: "QA",
      status: "測試中",
      security_level: "LOW",
      special_constraints: [
        "僅供 Execution Engine 自動化測試使用",
        "禁止修改 tests/ 目錄",
        "不含任何敏感資料",
      ],
      departments_active: ["品質保證部"],
    },
    {
      id: "ai-company-os",
      path: "/Users/louis/Desktop/ai-company-os",
      type: "Web Dashboard / Next.js",
      tech_stack: ["Next.js 16", "TypeScript", "Tailwind CSS v4", "shadcn/ui", "SQLite"],
      ai_company_phase: 7,
      status: "建設中",
      security_level: "MEDIUM",
      special_constraints: [
        "只聽 127.0.0.1:3100",
        "不暴露 HOME 目錄",
        "不顯示 API Key/Token",
      ],
      departments_active: ["技術工程部", "設計體驗部", "品質保證部"],
    },
  ];
}

export function getProjectById(id: string): RegisteredProject | null {
  return getRegisteredProjects().find((p) => p.id === id) || null;
}

export function getProjectStats() {
  const projects = getRegisteredProjects();
  return {
    total: projects.length,
    active: projects.filter((p) => p.status === "進行中").length,
    building: projects.filter((p) => p.status === "建設中").length,
    initialized: projects.filter((p) => typeof p.ai_company_phase === "number").length,
  };
}
