import { Header } from "@/components/layout/Header";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Users, AlertCircle } from "lucide-react";
import { getAllClients, getClientStats } from "@/lib/adapters/clients";
import { getAllServices } from "@/lib/adapters/services";

const STAGE_LABELS: Record<string, string> = {
  lead: "潛在客戶", discovery: "需求訪談", research: "市場研究",
  proposal: "提案中", quotation: "報價中", ceo_approval: "待 CEO 核准",
  client_approval: "待客戶核准", kickoff: "專案啟動", design: "設計中",
  development: "開發中", marketing: "行銷推廣", qa: "QA 驗收",
  codex: "Codex 審查", delivery: "交付", maintenance: "維護中", closed: "已結案",
};

export default function ClientsPage() {
  const clients = getAllClients();
  const stats = getClientStats();
  const services = getAllServices();

  return (
    <div className="flex flex-col h-full">
      <Header
        title="客戶 CRM"
        description={`${stats.total} 筆客戶資料 · ${stats.demo} 個示範案例`}
      />
      <div className="flex-1 overflow-y-auto p-6 space-y-6">

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <MetricCard label="客戶總數" value={stats.total} icon={Users} />
          <MetricCard label="實際客戶" value={stats.real} icon={Users} variant={stats.real > 0 ? "success" : "default"} />
          <MetricCard label="示範案例" value={stats.demo} icon={Users} />
          <MetricCard label="已轉換" value={stats.byStatus?.CONVERTED || 0} icon={Users} variant="success" />
        </div>

        {/* Demo notice */}
        {stats.demo > 0 && (
          <div className="rounded-lg bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 p-3 flex items-start gap-2">
            <AlertCircle className="size-4 text-purple-500 mt-0.5 shrink-0" />
            <p className="text-xs text-purple-700 dark:text-purple-400">
              <strong>DEMO 標記：</strong>以下含 DEMO- 前綴的客戶為虛構示範案例，不代表真實客戶或交易。
            </p>
          </div>
        )}

        {/* Client cards */}
        {clients.length === 0 ? (
          <EmptyState icon={Users} title="尚無客戶資料" description="在 ~/.ai-company/business/clients/ 建立客戶資料夾後，此頁將自動顯示" />
        ) : (
          <section className="space-y-4">
            {clients.map((client) => {
              const fm = client.frontMatter;
              const stage = STAGE_LABELS[fm.project_stage || ""] || fm.project_stage || "—";
              return (
                <div key={client.id} className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5">
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{fm.company_name}</span>
                        {client.isDemo && <StatusBadge status="DEMO" />}
                      </div>
                      <p className="text-xs text-zinc-400 font-mono">{fm.client_id}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge status={fm.lead_status || "NEW"} />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                    <div>
                      <p className="text-xs text-zinc-400 mb-0.5">業務類型</p>
                      <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">{fm.business_type || "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400 mb-0.5">公司規模</p>
                      <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">{fm.company_size || "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400 mb-0.5">專案階段</p>
                      <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">{stage}</p>
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400 mb-0.5">可用文件</p>
                      <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">{client.documentsAvailable.length} 份</p>
                    </div>
                  </div>

                  {/* Finance */}
                  {fm.finance && (
                    <div className="grid grid-cols-3 gap-3 mb-4 p-3 rounded-md bg-zinc-50 dark:bg-zinc-900">
                      <div>
                        <p className="text-xs text-zinc-400">建置費</p>
                        <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                          {fm.finance.setup_fee ? `TWD ${fm.finance.setup_fee.toLocaleString()}` : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-zinc-400">月費</p>
                        <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                          {fm.finance.monthly_fee ? `TWD ${fm.finance.monthly_fee.toLocaleString()}/月` : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-zinc-400">已付款</p>
                        <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          {fm.finance.total_paid ? `TWD ${fm.finance.total_paid.toLocaleString()}` : "—"}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* BANT */}
                  {fm.bant && (
                    <div className="flex items-center gap-4">
                      <p className="text-xs text-zinc-400">BANT 評分</p>
                      {[
                        { label: "B", score: fm.bant.budget },
                        { label: "A", score: fm.bant.authority },
                        { label: "N", score: fm.bant.need },
                        { label: "T", score: fm.bant.timeline },
                      ].map(({ label, score }) => (
                        <div key={label} className="flex items-center gap-1">
                          <span className="text-xs text-zinc-400">{label}</span>
                          <div className="flex gap-0.5">
                            {[1,2,3,4,5].map((i) => (
                              <div key={i} className={`size-1.5 rounded-sm ${i <= (score || 0) ? "bg-blue-500" : "bg-zinc-200 dark:bg-zinc-700"}`} />
                            ))}
                          </div>
                        </div>
                      ))}
                      <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 ml-auto">
                        總分 {fm.bant.total}/20
                      </span>
                    </div>
                  )}

                  {/* Documents */}
                  <div className="mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                    <p className="text-xs text-zinc-400 mb-1.5">關聯文件</p>
                    <div className="flex flex-wrap gap-1">
                      {client.documentsAvailable.map((doc) => (
                        <span key={doc} className="text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-500 px-1.5 py-0.5 rounded font-mono">
                          {doc}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {/* Service catalog summary */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">服務目錄（{services.length} 項）</h2>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 dark:border-zinc-800">
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">代碼</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">服務名稱</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500 hidden md:table-cell">建置費</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500 hidden md:table-cell">月費</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50 dark:divide-zinc-900">
                {services.map((svc) => (
                  <tr key={svc.code} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors">
                    <td className="px-4 py-2 font-mono text-xs text-blue-600 dark:text-blue-400">{svc.code}</td>
                    <td className="px-4 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200">{svc.name}</td>
                    <td className="px-4 py-2 text-xs text-zinc-500 hidden md:table-cell">{svc.setup_fee_range}</td>
                    <td className="px-4 py-2 text-xs text-zinc-500 hidden md:table-cell">{svc.monthly_fee_range}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
