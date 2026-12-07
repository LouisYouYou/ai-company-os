import { NextRequest, NextResponse } from "next/server";
import { getTasks, createTask, getTaskStats } from "@/lib/execution/queue";
import { CreateTaskSchema } from "@/lib/parsers/schemas";

export async function GET() {
  try {
    const tasks = getTasks(100);
    const stats = getTaskStats();
    return NextResponse.json({ tasks, stats });
  } catch {
    return NextResponse.json({ error: "任務資料載入失敗" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = CreateTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "輸入驗證失敗", details: parsed.error.flatten() }, { status: 400 });
    }

    const { title, description, project_id, department, agent_id, skill_id, mode, require_codex_review, ai_engine, ollama_model, local_only, attachments } = parsed.data;

    const task = createTask({
      title,
      description,
      project_id,
      department,
      agent_id,
      skill_id,
      mode,
      require_codex_review,
      status: mode === "modify" ? "PENDING_APPROVAL" : "DRAFT",
      approval_required: mode === "modify",
      ai_engine,
      ollama_model,
      local_only,
      attachments,
    });

    return NextResponse.json({ task }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "任務建立失敗" }, { status: 500 });
  }
}
