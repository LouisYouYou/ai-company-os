import { Header } from "@/components/layout/Header";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { BarChart3, AlertCircle } from "lucide-react";
import { getAllServices } from "@/lib/adapters/services";
import { getQuotationStats } from "@/lib/adapters/quotations";

const HOURLY_RATES = [
  { role: "AI Engineer", range: "2,000 – 3,000 TWD/hr" },
  { role: "Full-Stack Engineer", range: "1,500 – 2,500 TWD/hr" },
  { role: "UI/UX Designer", range: "1,500 – 2,500 TWD/hr" },
  { role: "SEO Consultant", range: "1,500 – 2,000 TWD/hr" },
  { role: "Project Manager", range: "1,000 – 1,500 TWD/hr" },
];

const THIRD_PARTY = [
  { name: "Vercel Pro", est: "~650 TWD/月" },
  { name: "Supabase Pro", est: "~800 TWD/月" },
  { name: "Claude API", est: "依用量（UNKNOWN）" },
  { name: "LINE Messaging API", est: "0 – 5,000+ TWD/月" },
  { name: "Google Maps Platform", est: "0 – 3,200+ TWD/月" },
];

const COST_CATEGORIES = [
  { code: "SETUP", desc: "一次性建置費" },
  { code: "MAINT", desc: "月費（維護）" },
  { code: "API", desc: "第三方 API 訂閱" },
  { code: "INFRA", desc: "主機/DB 費用（Vercel、Supabase）" },
  { code: "TOKEN", desc: "LLM API 用量（Claude、OpenAI）" },
  { code: "ADDON", desc: "額外功能（Scope 外）" },
  { code: "LABOR", desc: "設計/工程估工時費" },
  { code: "RISK", desc: "15–20% 風險緩衝" },
];

export default function CostsPage() {
  const stats = getQuotationStats();
  const services = getAllServices();

  return (
    <div className="flex flex-col h-full">
      <Header
        title="成本 & 報告"
        description="費率參考 · 成本結構 · 累計報價"
      />
      <div className="flex-1 overflow-y-auto p-6 space-y-6">

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <MetricCard
            label="累計報價建置費"
            value={stats.totalSetupFee > 0 ? `TWD ${stats.totalSetupFee.toLocaleString()}` : "—"}
            icon={BarChart3}
            variant={stats.totalSetupFee > 0 ? "success" : "default"}
            unknown={stats.totalSetupFee === 0}
            sub="含 DEMO"
          />
          <MetricCard
            label="累計月費"
            value={stats.totalMonthlyFee > 0 ? `TWD ${stats.totalMonthlyFee.toLocaleString()}` : "—"}
            icon={BarChart3}
            unknown={stats.totalMonthlyFee === 0}
            sub="含 DEMO"
          />
          <MetricCard
            label="Claude API 用量"
            value="UNKNOWN"
            icon={BarChart3}
            unknown={true}
            sub="需手動查詢"
          />
          <MetricCard
            label="Codex API 用量"
            value="UNKNOWN"
            icon={BarChart3}
            unknown={true}
            sub="需手動查詢"
          />
        </div>

        {/* Unknown notice */}
        <div className="rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3 flex items-start gap-2">
          <AlertCircle className="size-4 text-zinc-400 mt-0.5 shrink-0" />
          <p className="text-xs text-zinc-500">
            <strong>UNKNOWN 標記：</strong>Claude API、Codex API 實際用量與費用無法從本機檔案取得，需登入 Anthropic Console 手動查詢。本 Dashboard 不會假造成本數字。
          </p>
        </div>

        {/* Cost structure */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">成本分類（8 類）</h2>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 dark:border-zinc-800">
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500 w-24">代碼</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">說明</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50 dark:divide-zinc-900">
                {COST_CATEGORIES.map((c) => (
                  <tr key={c.code} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                    <td className="px-4 py-2.5 font-mono text-xs text-blue-600 dark:text-blue-400">{c.code}</td>
                    <td className="px-4 py-2.5 text-xs text-zinc-600 dark:text-zinc-400">{c.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Hourly rates */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">內部時薪（估算用途，不對外揭露）</h2>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 dark:border-zinc-800">
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">角色</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">估算時薪</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50 dark:divide-zinc-900">
                {HOURLY_RATES.map((r) => (
                  <tr key={r.role} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                    <td className="px-4 py-2.5 text-xs text-zinc-700 dark:text-zinc-300">{r.role}</td>
                    <td className="px-4 py-2.5 text-xs text-zinc-500">{r.range}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Third-party costs */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">第三方月費估算</h2>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 dark:border-zinc-800">
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">服務</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-zinc-500">月費估算</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50 dark:divide-zinc-900">
                {THIRD_PARTY.map((t) => (
                  <tr key={t.name} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                    <td className="px-4 py-2.5 text-xs text-zinc-700 dark:text-zinc-300">{t.name}</td>
                    <td className={`px-4 py-2.5 text-xs ${t.est.includes("UNKNOWN") ? "text-zinc-300 dark:text-zinc-700" : "text-zinc-500"}`}>
                      {t.est}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Service fee ranges */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">服務費率範圍（全部 11 項）</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {services.map((svc) => (
              <div key={svc.code} className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3">
                <div className="flex items-center gap-2 mb-2">
                  <code className="text-xs font-mono text-blue-600 dark:text-blue-400">{svc.code}</code>
                  <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">{svc.name}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-xs text-zinc-400">建置費</p>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">{svc.setup_fee_range}</p>
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">月費</p>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">{svc.monthly_fee_range}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <p className="text-xs text-zinc-400 pb-4">
          費率來源：<code className="font-mono">~/.ai-company/business/pricing/PRICING-MODEL.md</code>
        </p>
      </div>
    </div>
  );
}
