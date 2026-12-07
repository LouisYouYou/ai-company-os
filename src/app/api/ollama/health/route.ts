import { NextResponse } from "next/server";
import { getOllamaProvider } from "@/lib/ollama/provider";
import { getOllamaInFlight, getOllamaQueueDepth } from "@/lib/ollama/concurrencyGate";

export async function GET() {
  try {
    const provider = getOllamaProvider();
    const status = await provider.health();
    return NextResponse.json({
      ...status,
      concurrency: { inFlight: getOllamaInFlight(), queued: getOllamaQueueDepth() },
    });
  } catch (err) {
    return NextResponse.json(
      { online: false, error: String(err), checkedAt: new Date().toISOString() },
      { status: 503 }
    );
  }
}
