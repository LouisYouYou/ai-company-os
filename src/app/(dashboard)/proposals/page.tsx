import { Header } from "@/components/layout/Header";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { FileText, AlertCircle } from "lucide-react";
import { getAllClients } from "@/lib/adapters/clients";

export default function ProposalsPage() {
  const clients = getAllClients();
  const proposalClients = clients.filter((c) =>
    c.documentsAvailable.includes("BUSINESS-PROPOSAL.md")
  );

  return (
    <div className="flex flex-col h-full">
      <Header
        title="商業提案"
        description={`${proposalClients.length} 份提案 · 正式提案需 CEO 核准後方可發送`}
      />
      <div className="flex-1 overflow-y-auto p-6 space-y-6">

        {/* Security notice */}
        <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 flex items-start gap-2">
          <AlertCircle className="size-4 text-amber-500 mt-0.5 shrink-0" />
          <p className="text-xs text-amber-700 dark:text-amber-400">
            <strong>安全提醒：</strong>正式提案文件不得自動發送給客戶。所有對外文件必須取得 CEO 明確核准，並手動透過適當管道傳遞。
          </p>
        </div>

        {proposalClients.length === 0 ? (
          <EmptyState icon={FileText} title="尚無提案資料"
            description="在客戶資料夾中建立 BUSINESS-PROPOSAL.md 後，此頁將自動顯示"
          />
        ) : (
          <section className="space-y-4">
            {proposalClients.map((client) => {
              const fm = client.frontMatter;
              return (
                <div key={client.id} className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5">
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{fm.company_name}</span>
                        {client.isDemo && <StatusBadge status="DEMO" />}
                        <StatusBadge status="PENDING_APPROVAL" />
                      </div>
                      <p className="text-xs text-zinc-400 font-mono">{fm.client_id} · BUSINESS-PROPOSAL.md</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-zinc-400 mb-1">提案狀態</p>
                      <p className="text-sm text-zinc-700 dark:text-zinc-300">草稿 / 待 CEO 核准</p>
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400 mb-1">建立日期</p>
                      <p className="text-sm text-zinc-700 dark:text-zinc-300">
                        {fm.timestamps?.created_at ? String(fm.timestamps.created_at).slice(0, 10) : "—"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 p-3 rounded-md bg-zinc-50 dark:bg-zinc-900 text-xs text-zinc-500">
                    文件路徑：<code className="font-mono">~/.ai-company/business/clients/{client.id}/BUSINESS-PROPOSAL.md</code>
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                      <span className="size-2 rounded-full bg-red-400 inline-block" />
                      未核准 — 不可對外發送
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {/* Business workflow phases */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">商業提案工作流程</h2>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4">
            <div className="flex flex-wrap gap-2 items-center">
              {[
                "Lead", "Discovery", "Research", "Proposal", "Quotation",
                "CEO核准 ✋", "客戶核准 ✋", "Kickoff", "Development", "QA", "Delivery"
              ].map((step, i, arr) => (
                <div key={step} className="flex items-center gap-2">
                  <span className={`text-xs px-2 py-1 rounded font-medium ${
                    step.includes("✋")
                      ? "bg-red-50 dark:bg-red-950 text-red-600 dark:text-red-400 ring-1 ring-red-200 dark:ring-red-800"
                      : "bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400"
                  }`}>
                    {step}
                  </span>
                  {i < arr.length - 1 && <span className="text-zinc-300 dark:text-zinc-700">→</span>}
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-zinc-400">
              ✋ 標記為強制人工決策點。CEO 核准與客戶核准均不可自動化。
            </p>
          </div>
        </section>

        <p className="text-xs text-zinc-400 pb-4">
          資料來源：<code className="font-mono">~/.ai-company/business/clients/*/BUSINESS-PROPOSAL.md</code>
        </p>
      </div>
    </div>
  );
}
