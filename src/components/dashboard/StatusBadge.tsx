import { cn } from "@/lib/utils";

type BadgeVariant = "default" | "success" | "warning" | "danger" | "info" | "muted" | "demo";

const STATUS_MAP: Record<string, BadgeVariant> = {
  // Task statuses
  DRAFT: "muted",
  PENDING_APPROVAL: "warning",
  QUEUED: "info",
  RUNNING: "info",
  REVIEWING: "warning",
  COMPLETED: "success",
  FAILED: "danger",
  CANCELLED: "muted",
  BLOCKED: "danger",
  TIMED_OUT: "warning",
  // Lead statuses
  NEW: "info",
  QUALIFIED: "success",
  NURTURING: "warning",
  COLD: "muted",
  CONVERTED: "success",
  LOST: "danger",
  // Project statuses
  進行中: "info",
  建設中: "warning",
  已完成: "success",
  暫停: "muted",
  // Quality
  PASS: "success",
  FAIL: "danger",
  UNKNOWN: "muted",
  // Other
  DEMO: "demo",
  installed: "success",
  unverified: "warning",
  unavailable: "muted",
};

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  default: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  success: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 ring-1 ring-emerald-200 dark:ring-emerald-800",
  warning: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300 ring-1 ring-amber-200 dark:ring-amber-800",
  danger: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300 ring-1 ring-red-200 dark:ring-red-800",
  info: "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 ring-1 ring-blue-200 dark:ring-blue-800",
  muted: "bg-zinc-100 text-zinc-400 dark:bg-zinc-900 dark:text-zinc-500",
  demo: "bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300 ring-1 ring-purple-200 dark:ring-purple-800",
};

interface StatusBadgeProps {
  status: string;
  variant?: BadgeVariant;
  size?: "sm" | "md";
}

export function StatusBadge({ status, variant, size = "sm" }: StatusBadgeProps) {
  const resolved = variant || STATUS_MAP[status] || "default";
  return (
    <span className={cn(
      "inline-flex items-center rounded-full font-medium",
      size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-sm",
      VARIANT_STYLES[resolved]
    )}>
      {status}
    </span>
  );
}
