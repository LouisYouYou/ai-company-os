import { NextRequest, NextResponse } from "next/server";
import { getOllamaProvider } from "@/lib/ollama/provider";
import { acquireOllamaSlot } from "@/lib/ollama/concurrencyGate";
import { getCompatibleModels, ROUTING_DEFAULTS } from "@/lib/ollama/modelRegistry";
import { z } from "zod";

const ChatRequestSchema = z.object({
  model: z.string().optional(),
  messages: z.array(z.object({
    role: z.enum(["system", "user", "assistant"]),
    content: z.string(),
  })),
  // think: false disables Qwen3 extended thinking (much faster for simple tasks)
  think: z.boolean().optional(),
  format: z.record(z.string(), z.unknown()).optional(),
  options: z.object({
    num_ctx: z.number().optional(),
    temperature: z.number().optional(),
  }).optional(),
});

// UI test endpoint — not used by the task execution path.
// Security: Ollama stays local; this route only forwards to 127.0.0.1.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = ChatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "輸入驗證失敗", details: parsed.error.flatten() }, { status: 400 });
    }

    const { messages, think, format, options } = parsed.data;
    const compatibleModels = getCompatibleModels();
    if (compatibleModels.length === 0) {
      return NextResponse.json({ error: "目前沒有相容的本地模型" }, { status: 503 });
    }

    const modelName = parsed.data.model ?? ROUTING_DEFAULTS.general;

    const release = await acquireOllamaSlot();
    try {
      const provider = getOllamaProvider();
      // Pass req.signal so client disconnects abort the in-flight Ollama request
      // and release the concurrency slot promptly (prevents zombie requests).
      const result = await provider.chat({ model: modelName, messages, think, format, options }, req.signal);
      return NextResponse.json({
        content: result.content,
        thinking: result.thinking,
        metrics: result.metrics,
        model: modelName,
      });
    } finally {
      release();
    }
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
