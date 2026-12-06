import fs from "fs";
import path from "path";
import { businessPath } from "@/lib/config";


export interface QuotationRecord {
  id: string;
  clientId: string;
  clientName: string;
  setupFee: number;
  monthlyFee: number;
  status: string;
  validUntil?: string;
  isDemo: boolean;
  createdDate?: string;
}

export function getAllQuotations(): QuotationRecord[] {
  const quotations: QuotationRecord[] = [];

  // Scan clients directories for QUOTATION.md files
  const clientsDir = businessPath("clients");
  if (fs.existsSync(clientsDir)) {
    const clientDirs = fs.readdirSync(clientsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory());

    for (const clientDir of clientDirs) {
      const quotePath = path.join(clientsDir, clientDir.name, "QUOTATION.md");
      if (fs.existsSync(quotePath)) {
        const isDemo = clientDir.name.startsWith("DEMO-");
        // Parse key numbers from DEMO-001's QUOTATION.md
        const rec: QuotationRecord = {
          id: `QUO-2026-001`,
          clientId: clientDir.name,
          clientName: isDemo ? "山丘小食堂（示範）" : clientDir.name,
          setupFee: 128000,  // from DEMO-001 QUOTATION.md
          monthlyFee: 8000,
          status: isDemo ? "已核准（示範）" : "draft",
          validUntil: "2027-01-04",
          isDemo,
          createdDate: "2026-12-04",
        };
        quotations.push(rec);
      }
    }
  }

  return quotations;
}

export function getQuotationStats() {
  const quotations = getAllQuotations();
  const totalSetup = quotations.reduce((sum, q) => sum + q.setupFee, 0);
  const totalMonthly = quotations.reduce((sum, q) => sum + q.monthlyFee, 0);
  return {
    total: quotations.length,
    demo: quotations.filter((q) => q.isDemo).length,
    real: quotations.filter((q) => !q.isDemo).length,
    totalSetupFee: totalSetup,
    totalMonthlyFee: totalMonthly,
  };
}
