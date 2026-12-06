"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  Bot,
  FolderKanban,
  Users,
  FileText,
  Receipt,
  ListTodo,
  ShieldCheck,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Executive Dashboard", icon: LayoutDashboard },
  { href: "/organization", label: "組織架構", icon: Building2 },
  { href: "/agents", label: "Agents", icon: Bot },
  { href: "/projects", label: "專案", icon: FolderKanban },
  { href: "/clients", label: "客戶 CRM", icon: Users },
  { href: "/proposals", label: "商業提案", icon: FileText },
  { href: "/quotations", label: "報價管理", icon: Receipt },
  { href: "/tasks", label: "任務中心", icon: ListTodo },
  { href: "/quality", label: "品質 & 安全", icon: ShieldCheck },
  { href: "/costs", label: "成本 & 報告", icon: BarChart3 },
  { href: "/settings", label: "系統設定", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        "flex flex-col h-screen border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 transition-all duration-200 shrink-0",
        collapsed ? "w-16" : "w-60"
      )}
    >
      {/* Logo */}
      <div className={cn("flex items-center h-14 border-b border-zinc-200 dark:border-zinc-800 px-4", collapsed && "justify-center")}>
        {!collapsed && (
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">Louis You AI Co.</span>
            <span className="text-xs text-zinc-400 dark:text-zinc-500">Phase 7 Dashboard</span>
          </div>
        )}
        {collapsed && <span className="text-sm font-bold text-blue-600">AI</span>}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-3 px-2">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed ? item.label : undefined}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors mb-0.5",
                active
                  ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                  : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100",
                collapsed && "justify-center px-2"
              )}
            >
              <item.icon className="size-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Collapse toggle */}
      <div className="border-t border-zinc-200 dark:border-zinc-800 p-2">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className={cn(
            "flex items-center w-full px-3 py-2 rounded-md text-xs text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors",
            collapsed && "justify-center"
          )}
        >
          {collapsed ? <ChevronRight className="size-4" /> : <><ChevronLeft className="size-4 mr-2" /><span>收合導覽</span></>}
        </button>
      </div>
    </aside>
  );
}
