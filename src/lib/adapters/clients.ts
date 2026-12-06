import fs from "fs";
import path from "path";
import { businessPath } from "@/lib/config";
import { parseMarkdownFile } from "@/lib/parsers/markdown";
import { ClientFrontMatterSchema, type ClientFrontMatter } from "@/lib/parsers/schemas";

export interface ClientRecord {
  id: string;
  frontMatter: ClientFrontMatter;
  excerpt: string;
  isDemo: boolean;
  documentsAvailable: string[];
}

const DOCUMENT_FILES = [
  "CLIENT-PROFILE.md",
  "DISCOVERY-NOTES.md",
  "MARKET-ANALYSIS.md",
  "BUSINESS-PROPOSAL.md",
  "QUOTATION.md",
  "PROJECT-SCOPE.md",
  "PROJECT-KICKOFF.md",
  "QA-ACCEPTANCE.md",
  "DELIVERY-REPORT.md",
  "MAINTENANCE-PLAN.md",
];

export function getAllClients(): ClientRecord[] {
  const clientsDir = businessPath("clients");
  if (!fs.existsSync(clientsDir)) return [];

  const clientDirs = fs.readdirSync(clientsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  return clientDirs.map((clientId) => {
    const profilePath = path.join(clientsDir, clientId, "CLIENT-PROFILE.md");
    const isDemo = clientId.startsWith("DEMO-");

    if (!fs.existsSync(profilePath)) {
      return {
        id: clientId,
        frontMatter: {
          client_id: clientId,
          company_name: clientId,
          lead_status: "UNKNOWN",
          is_demo: isDemo,
        } as ClientFrontMatter,
        excerpt: "客戶資料不完整",
        isDemo,
        documentsAvailable: [],
      };
    }

    try {
      const { data, excerpt } = parseMarkdownFile<ClientFrontMatter>(profilePath);
      const parsed = ClientFrontMatterSchema.safeParse({ ...data, is_demo: isDemo });
      const fm = parsed.success ? parsed.data : ({ ...data, is_demo: isDemo } as ClientFrontMatter);

      const baseDir = path.join(clientsDir, clientId);
      const documentsAvailable = DOCUMENT_FILES.filter((f) =>
        fs.existsSync(path.join(baseDir, f))
      );

      return {
        id: clientId,
        frontMatter: fm,
        excerpt: excerpt || "",
        isDemo,
        documentsAvailable,
      };
    } catch {
      return {
        id: clientId,
        frontMatter: {
          client_id: clientId,
          company_name: clientId,
          lead_status: "ERROR",
          is_demo: isDemo,
        } as ClientFrontMatter,
        excerpt: "資料讀取失敗",
        isDemo,
        documentsAvailable: [],
      };
    }
  });
}

export function getClientById(clientId: string): ClientRecord | null {
  const clients = getAllClients();
  return clients.find((c) => c.id === clientId) || null;
}

export function getClientStats() {
  const clients = getAllClients();
  const realClients = clients.filter((c) => !c.isDemo);
  const demoClients = clients.filter((c) => c.isDemo);

  const byStatus = clients.reduce(
    (acc, c) => {
      const status = c.frontMatter.lead_status || "UNKNOWN";
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  const totalRevenue = clients.reduce((sum, c) => {
    return sum + (c.frontMatter.finance?.setup_fee || 0) + (c.frontMatter.finance?.monthly_fee || 0) * 12;
  }, 0);

  return {
    total: clients.length,
    real: realClients.length,
    demo: demoClients.length,
    byStatus,
    totalRevenue,
  };
}
