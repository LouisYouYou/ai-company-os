import { NextRequest, NextResponse } from "next/server";
import { getOllamaProvider } from "@/lib/ollama/provider";
import { z } from "zod";

const StopRequestSchema = z.object({
  model: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = StopRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "輸入驗證失敗" }, { status: 400 });
    }

    const provider = getOllamaProvider();
    await provider.stopModel(parsed.data.model);
    return NextResponse.json({ stopped: true, model: parsed.data.model });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
