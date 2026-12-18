"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  LayoutDashboard,
  Users,
  Utensils,
  TrendingUp,
  Dumbbell,
  Calendar,
  FileBarChart,
  Pill,
  Settings,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/types/database";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/shared/ui";

const NAV_ITEMS = [
  { href: "/admin/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/athletes", label: "Athletes", icon: Users },
  { href: "/admin/diet", label: "Diet Management", icon: Utensils },
  { href: "/admin/workouts", label: "Workout Management", icon: Dumbbell },
  { href: "/admin/progress", label: "Body Progress", icon: TrendingUp },
  { href: "/admin/calendar", label: "Calendar", icon: Calendar },
  { href: "/admin/reports", label: "Reports", icon: FileBarChart },
  {
    href: "/admin/medicine-tracker",
    label: "Medicine Tracker",
    icon: Pill,
  },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminShell({
  profile,
  children,
}: {
  profile: Profile;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#08090B] border-r border-[#272B32]">
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#272B32]">
        <Link href="/admin/dashboard" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#C6FF45] text-[#08090B] flex items-center justify-center">
            <Activity className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div>
            <span className="font-bold tracking-tight text-sm text-white block leading-none">
              ATHLETIX <span className="text-[#C6FF45]">PRO</span>
            </span>
            <span className="text-[10px] text-[#90949E] tracking-wider uppercase">
              Coach &amp; Admin
            </span>
          </div>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-[#90949E] hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all",
                active
                  ? "bg-[#C6FF45] text-[#08090B] font-semibold shadow-sm"
                  : "text-[#90949E] hover:bg-[#121419] hover:text-white"
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="flex-1">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#272B32] space-y-3">
        <div className="rounded-xl bg-[#121419] border border-[#272B32] p-3">
          <p className="text-xs font-semibold text-white truncate">
            {profile.full_name || profile.email}
          </p>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <Badge variant="lime" className="text-[10px]">
              {profile.role.replace(/_/g, " ")}
            </Badge>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm text-[#90949E] hover:bg-[#191C22] hover:text-white transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-transparent text-white flex relative overflow-x-hidden">
      {/* Cinematic Ambient Studio Glow */}
      <div className="pointer-events-none fixed -top-32 left-48 w-[520px] h-[400px] rounded-full bg-[#C6FF45]/[0.06] blur-[150px] z-0" />
      <div className="pointer-events-none fixed bottom-0 right-0 w-[420px] h-[360px] rounded-full bg-white/[0.025] blur-[140px] z-0" />
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen z-20">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden h-14 border-b border-[#272B32] bg-[#08090B]/95 backdrop-blur px-4 flex items-center justify-between sticky top-0 z-30">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 -ml-2 text-[#90949E] hover:text-white"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-bold text-sm">
            ATHLETIX <span className="text-[#C6FF45]">PRO</span>
          </span>
          <div className="w-8" />
        </header>

        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
