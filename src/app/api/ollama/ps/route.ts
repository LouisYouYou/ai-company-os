import { NextResponse } from "next/server";
import { getOllamaProvider } from "@/lib/ollama/provider";

export async function GET() {
  try {
    const provider = getOllamaProvider();
    const running = await provider.listRunning();
    return NextResponse.json({ models: running });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 503 });
  }
}
