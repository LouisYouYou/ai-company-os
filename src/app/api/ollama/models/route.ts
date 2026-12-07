import { NextResponse } from "next/server";
import { getOllamaProvider } from "@/lib/ollama/provider";
import { MODEL_REGISTRY } from "@/lib/ollama/modelRegistry";

export async function GET() {
  try {
    const provider = getOllamaProvider();
    const installed = await provider.listModels();

    // Merge installed list with registry metadata
    const enriched = installed.map((m) => {
      const reg = MODEL_REGISTRY.find((r) => r.name === m.name);
      return {
        ...m,
        purpose: reg?.purpose ?? "general",
        defaultFor: reg?.defaultFor ?? [],
        recommended: reg?.recommended ?? false,
        experimental: reg?.experimental ?? !m.isCompatible,
        benchmarkTps: reg?.benchmarkTps,
      };
    });

    return NextResponse.json({ models: enriched });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 503 });
  }
}
