import { NextResponse } from "next/server";
import { getAllClients, getClientStats } from "@/lib/adapters/clients";
import { getAllQuotations } from "@/lib/adapters/quotations";
import { getAllServices } from "@/lib/adapters/services";

export async function GET() {
  try {
    const clients = getAllClients();
    const stats = getClientStats();
    const quotations = getAllQuotations();
    const services = getAllServices();
    return NextResponse.json({ clients, stats, quotations, services });
  } catch {
    return NextResponse.json({ error: "客戶資料載入失敗" }, { status: 500 });
  }
}
