import { NextRequest, NextResponse } from "next/server";
import {
  getTaskById,
  updateTaskStatus,
  getExecutionLogs,
  isValidTransition,
} from "@/lib/execution/queue";
import { cancelProcess } from "@/lib/execution/processManager";
import { z } from "zod";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const task = getTaskById(id);
  if (!task) return NextResponse.json({ error: "任務不存在" }, { status: 404 });
  const logs = getExecutionLogs(id);
  return NextResponse.json({ task, logs });
}

const ActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("submit") }),
  z.object({ action: z.literal("approve"), approved_by: z.string().min(1).max(100) }),
  z.object({ action: z.literal("reject") }),
  z.object({ action: z.literal("cancel") }),
  z.object({ action: z.literal("resubmit") }),
]);

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const task = getTaskById(id);
  if (!task) return NextResponse.json({ error: "任務不存在" }, { status: 404 });

  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "請求格式錯誤" }, { status: 400 });
  }

  const parsed = ActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "動作格式錯誤", details: parsed.error.flatten() }, { status: 400 });
  }

  const { action } = parsed.data;
  const now = new Date().toISOString();

  switch (action) {
    case "submit": {
      if (task.status !== "DRAFT") {
        return NextResponse.json({ error: `submit 只適用於 DRAFT 狀態（目前: ${task.status}）` }, { status: 409 });
      }
      if (task.approval_required) {
        return NextResponse.json({ error: "此任務需要核准流程，請使用 approve 動作" }, { status: 403 });
      }
      if (!isValidTransition("DRAFT", "QUEUED")) {
        return NextResponse.json({ error: "無效的狀態轉換" }, { status: 409 });
      }
      updateTaskStatus(id, "QUEUED");
      return NextResponse.json({ success: true, status: "QUEUED" });
    }

    case "approve": {
      if (task.status !== "PENDING_APPROVAL") {
        return NextResponse.json({ error: `approve 只適用於 PENDING_APPROVAL 狀態（目前: ${task.status}）` }, { status: 409 });
      }
      if (!isValidTransition("PENDING_APPROVAL", "QUEUED")) {
        return NextResponse.json({ error: "無效的狀態轉換" }, { status: 409 });
      }
      const { approved_by } = parsed.data as { action: "approve"; approved_by: string };
      updateTaskStatus(id, "QUEUED", {
        approved_by,
        approved_at: now,
      });
      return NextResponse.json({ success: true, status: "QUEUED", approved_by });
    }

    case "reject": {
      if (task.status !== "PENDING_APPROVAL") {
        return NextResponse.json({ error: `reject 只適用於 PENDING_APPROVAL 狀態（目前: ${task.status}）` }, { status: 409 });
      }
      if (!isValidTransition("PENDING_APPROVAL", "CANCELLED")) {
        return NextResponse.json({ error: "無效的狀態轉換" }, { status: 409 });
      }
      updateTaskStatus(id, "CANCELLED", { completed_at: now });
      return NextResponse.json({ success: true, status: "CANCELLED" });
    }

    case "cancel": {
      const cancellable = ["DRAFT", "PENDING_APPROVAL", "QUEUED", "RUNNING", "REVIEWING"];
      if (!cancellable.includes(task.status)) {
        return NextResponse.json({ error: `${task.status} 狀態無法取消` }, { status: 409 });
      }
      if (!isValidTransition(task.status, "CANCELLED")) {
        return NextResponse.json({ error: "無效的狀態轉換" }, { status: 409 });
      }
      // Kill running process if any
      cancelProcess(id);
      updateTaskStatus(id, "CANCELLED", { completed_at: now });
      return NextResponse.json({ success: true, status: "CANCELLED" });
    }

    case "resubmit": {
      const resubmittable = ["FAILED", "CANCELLED", "BLOCKED", "TIMED_OUT"];
      if (!resubmittable.includes(task.status)) {
        return NextResponse.json({ error: `${task.status} 狀態無法重新提交` }, { status: 409 });
      }
      if (!isValidTransition(task.status, "QUEUED")) {
        return NextResponse.json({ error: "無效的狀態轉換" }, { status: 409 });
      }
      updateTaskStatus(id, "QUEUED");
      return NextResponse.json({ success: true, status: "QUEUED" });
    }
  }
}
