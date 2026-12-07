import { NextRequest, NextResponse } from "next/server";
import { getOllamaProvider } from "@/lib/ollama/provider";
import { EMBEDDING_MODEL } from "@/lib/ollama/modelRegistry";
import { z } from "zod";

const EmbedRequestSchema = z.object({
  input: z.union([z.string(), z.array(z.string())]),
  scope: z.string().min(1).max(100),  // namespace for knowledge base isolation
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = EmbedRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "輸入驗證失敗", details: parsed.error.flatten() }, { status: 400 });
    }

    const { input, scope } = parsed.data;
    const provider = getOllamaProvider();
    const vectors = await provider.embed(input);

    return NextResponse.json({
      model: EMBEDDING_MODEL,
      scope,
      dimensions: vectors[0]?.length ?? 0,
      count: vectors.length,
      // Return Float32Array as plain number arrays for JSON serialization
      embeddings: vectors.map((v) => Array.from(v)),
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
