import { NextResponse } from "next/server";
import { getCompanyInfo, getDepartments, getDepartmentAgents, getQualityGateSummary } from "@/lib/adapters/company";
import { getAgentStats } from "@/lib/adapters/agents";
import { getSkillStats } from "@/lib/adapters/skills";
import { getClientStats } from "@/lib/adapters/clients";
import { getProjectStats } from "@/lib/adapters/projects";
import { getQuotationStats } from "@/lib/adapters/quotations";

export async function GET() {
  try {
    const company = getCompanyInfo();
    const agentStats = getAgentStats();
    const skillStats = getSkillStats();
    const clientStats = getClientStats();
    const projectStats = getProjectStats();
    const quotationStats = getQuotationStats();
    const qualityGate = getQualityGateSummary();

    return NextResponse.json({
      company,
      agentStats,
      skillStats,
      clientStats,
      projectStats,
      quotationStats,
      qualityGate,
      departments: getDepartments(),
      departmentAgents: getDepartmentAgents(),
    });
  } catch {
    return NextResponse.json({ error: "資料載入失敗" }, { status: 500 });
  }
}
