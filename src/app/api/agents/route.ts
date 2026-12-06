import { NextResponse } from "next/server";
import { getAllAgents, getAgentStats } from "@/lib/adapters/agents";
import { getAllSkills } from "@/lib/adapters/skills";

export async function GET() {
  try {
    const agents = getAllAgents();
    const skills = getAllSkills();
    const stats = getAgentStats();
    return NextResponse.json({ agents, skills, stats });
  } catch {
    return NextResponse.json({ error: "Agent 資料載入失敗" }, { status: 500 });
  }
}
