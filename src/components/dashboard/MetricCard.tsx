import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

interface MetricCardProps {
  label: string;
  value: string | number;
  sub?: string;
  icon?: LucideIcon;
  trend?: "up" | "down" | "neutral";
  variant?: "default" | "success" | "warning" | "danger";
  unknown?: boolean;
}

export function MetricCard({ label, value, sub, icon: Icon, variant = "default", unknown }: MetricCardProps) {
  return (
    <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 leading-tight">{label}</p>
        {Icon && (
          <Icon className={cn(
            "size-4 shrink-0 mt-0.5",
            variant === "success" ? "text-emerald-500" :
            variant === "warning" ? "text-amber-500" :
            variant === "danger" ? "text-red-500" :
            "text-zinc-400"
          )} />
        )}
      </div>
      <div className="mt-2">
        <span className={cn(
          "text-2xl font-semibold tabular-nums",
          unknown ? "text-zinc-300 dark:text-zinc-700" :
          variant === "success" ? "text-emerald-600 dark:text-emerald-400" :
          variant === "warning" ? "text-amber-600 dark:text-amber-400" :
          variant === "danger" ? "text-red-600 dark:text-red-400" :
          "text-zinc-900 dark:text-zinc-100"
        )}>
          {unknown ? "—" : value}
        </span>
      </div>
      {sub && (
        <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500 leading-tight">{sub}</p>
      )}
    </div>
  );
}
