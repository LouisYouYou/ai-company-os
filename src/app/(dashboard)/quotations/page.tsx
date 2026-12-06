import { Header } from "@/components/layout/Header";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Receipt, AlertCircle } from "lucide-react";
import { getAllQuotations, getQuotationStats } from "@/lib/adapters/quotations";
import { getAllServices } from "@/lib/adapters/services";

export default function QuotationsPage() {
  const quotations = getAllQuotations();
  const stats = getQuotationStats();
  const services = getAllServices();

  return (
    <div className="flex flex-col h-full">
      <Header
        title="報價管理"
        description={`${stats.total} 份報價單 · 幣別：TWD`}
      />
      <div className="flex-1 overflow-y-auto p-6 space-y-6">

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <MetricCard label="報價單總數" value={stats.total} icon={Receipt} />
          <MetricCard label="示範報價" value={stats.demo} icon={Receipt} />
          <MetricCard label="實際報價" value={stats.real} icon={Receipt}
            variant={stats.real > 0 ? "success" : "default"} />
          <MetricCard
            label="累計建置費"
            value={stats.totalSetupFee > 0 ? `TWD ${stats.totalSetupFee.toLocaleString()}` : "—"}
            icon={Receipt}
            variant={stats.totalSetupFee > 0 ? "success" : "default"}
            unknown={stats.totalSetupFee === 0}
          />
        </div>

        {/* Security notice */}
        <div className="rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 p-3 flex items-start gap-2">
          <AlertCircle className="size-4 text-red-500 mt-0.5 shrink-0" />
          <p className="text-xs text-red-700 dark:text-red-400">
            <strong>安全限制：</strong>正式報價不得自動發送給客戶。所有報價需 CEO 明確核准後，由 CEO 手動傳遞。
          </p>
        </div>

        {quotations.length === 0 ? (
          <EmptyState icon={Receipt} title="尚無報價資料"
            description="在客戶資料夾中建立 QUOTATION.md 後，此頁將自動顯示"
          />
        ) : (
          <section className="space-y-4">
            {quotations.map((quote) => (
              <div key={quote.id} className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5">
                <div className="flex items-start justify-between gap-4 mb-5">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <code className="text-sm font-semibold font-mono text-zinc-900 dark:text-zinc-100">{quote.id}</code>
                      {quote.isDemo && <StatusBadge status="DEMO" />}
                      <StatusBadge status={quote.status === "已核准（示範）" ? "COMPLETED" : "DRAFT"} />
                    </div>
                    <p className="text-xs text-zinc-500">{quote.clientName} · {quote.clientId}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-zinc-400">有效期限</p>
                    <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">{quote.validUntil || "—"}</p>
                  </div>
                </div>

                {/* Fee breakdown */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 rounded-lg bg-zinc-50 dark:bg-zinc-900 mb-4">
                  <div className="text-center">
                    <p className="text-xs text-zinc-400 mb-1">一次性建置費</p>
                    <p className="text-xl font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
                      TWD {quote.setupFee.toLocaleString()}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-zinc-400 mb-1">月費（維護）</p>
                    <p className="text-xl font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
                      TWD {quote.monthlyFee.toLocaleString()}
                      <span className="text-xs font-normal text-zinc-400">/月</span>
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-zinc-400 mb-1">年度估算（建置+月費×12）</p>
                    <p className="text-xl font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      TWD {(quote.setupFee + quote.monthlyFee * 12).toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Payment terms */}
                <div>
                  <p className="text-xs font-medium text-zinc-500 mb-2">付款方式</p>
                  <div className="flex gap-3">
                    {[
                      { label: "第一期", pct: "30%", when: "合約簽署" },
                      { label: "第二期", pct: "40%", when: "開發完成" },
                      { label: "第三期", pct: "30%", when: "交付驗收" },
                    ].map((p) => (
                      <div key={p.label} className="flex-1 text-center border border-zinc-200 dark:border-zinc-800 rounded-md p-2">
                        <p className="text-xs text-zinc-400">{p.label}</p>
                        <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">{p.pct}</p>
                        <p className="text-xs text-zinc-400">{p.when}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                  <span className="text-xs text-zinc-400">
                    建立日期：{quote.createdDate || "—"} ·
                    狀態：{quote.status}
                  </span>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* Pricing reference */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">服務費率參考</h2>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 dark:border-zinc-800">
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">服務</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">建置費範圍</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">月費範圍</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50 dark:divide-zinc-900">
                {services.slice(0, 6).map((svc) => (
                  <tr key={svc.code} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                    <td className="px-4 py-2">
                      <span className="text-xs font-mono text-blue-600 dark:text-blue-400 mr-2">{svc.code}</span>
                      <span className="text-xs text-zinc-700 dark:text-zinc-300">{svc.name}</span>
                    </td>
                    <td className="px-4 py-2 text-xs text-zinc-500">{svc.setup_fee_range}</td>
                    <td className="px-4 py-2 text-xs text-zinc-500">{svc.monthly_fee_range}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-zinc-400">
            完整費率：<code className="font-mono">~/.ai-company/business/pricing/PRICING-MODEL.md</code>
          </p>
        </section>
      </div>
    </div>
  );
}
