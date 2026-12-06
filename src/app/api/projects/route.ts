import { NextResponse } from "next/server";
import { getRegisteredProjects, getProjectStats } from "@/lib/adapters/projects";

export async function GET() {
  try {
    const projects = getRegisteredProjects();
    const stats = getProjectStats();
    return NextResponse.json({ projects, stats });
  } catch {
    return NextResponse.json({ error: "專案資料載入失敗" }, { status: 500 });
  }
}
