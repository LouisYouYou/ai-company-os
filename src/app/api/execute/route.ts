import { NextRequest, NextResponse } from "next/server";
import { executeCliCommand } from "@/lib/execution/bridge";
import { getTaskById } from "@/lib/execution/queue";
import { isAllowedCommand, requiresApproval, CODEX_READONLY_FLAG } from "@/lib/execution/whitelist";
import { z } from "zod";

const ExecuteSchema = z.object({
  cli: z.enum(["claude", "codex"]),
  args: z.array(z.string().max(500)).max(10),
  task_id: z.string(),
  project_id: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = ExecuteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "輸入驗證失敗" }, { status: 400 });
    }

    const { cli, args, task_id, project_id } = parsed.data;

    // Whitelist check (early, before task lookup)
    if (!isAllowedCommand(cli, args)) {
      return NextResponse.json({ error: "指令不在允許清單中" }, { status: 403 });
    }

    // Codex review must always include the read-only sandbox flag
    if (cli === "codex" && args[0] === "review") {
      if (!args.includes(CODEX_READONLY_FLAG)) {
        return NextResponse.json({ error: "codex review 必須包含唯讀沙盒旗標" }, { status: 403 });
      }
    }

    // Task must exist
    const task = getTaskById(task_id);
    if (!task) return NextResponse.json({ error: "任務不存在" }, { status: 404 });

    // Approval check: modify tasks or commands that require approval
    const needsApproval = task.mode === "modify" || requiresApproval(cli, args);
    if (needsApproval && !task.approved_by) {
      return NextResponse.json({ error: "此指令需要 CEO 核准" }, { status: 403 });
    }

    const result = await executeCliCommand(cli, args, task_id, project_id);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "執行失敗" }, { status: 500 });
  }
}
