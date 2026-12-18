"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Home,
  Utensils,
  Dumbbell,
  Calendar,
  TrendingUp,
  User,
  LogOut,
  FileBarChart,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/types/database";
import { cn } from "@/lib/utils";

const CLIENT_TABS = [
  { href: "/client/dashboard", label: "Home", icon: Home },
  { href: "/client/diet", label: "Diet", icon: Utensils },
  { href: "/client/workouts", label: "Workout", icon: Dumbbell },
  { href: "/client/progress", label: "Progress", icon: TrendingUp },
  { href: "/client/schedule", label: "Schedule", icon: Calendar },
];

export function ClientShell({
  profile,
  children,
}: {
  profile: Profile;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-transparent text-white flex flex-col pb-20 md:pb-6 relative overflow-x-hidden">
      {/* Cinematic Ambient Studio Glow */}
      <div className="pointer-events-none fixed -top-32 -left-32 w-[460px] h-[460px] rounded-full bg-[#C6FF45]/[0.07] blur-[140px] z-0" />
      <div className="pointer-events-none fixed bottom-0 right-0 w-[420px] h-[360px] rounded-full bg-[#C6FF45]/[0.03] blur-[150px] z-0" />
      <header className="h-14 border-b border-[#272B32]/80 bg-[#08090B]/80 backdrop-blur-xl px-4 md:px-8 flex items-center justify-between sticky top-0 z-30">
        <Link href="/client/dashboard" className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#C6FF45] text-[#08090B] flex items-center justify-center">
            <Activity className="w-4 h-4 stroke-[2.5]" />
          </div>
          <span className="font-bold text-sm tracking-tight">
            ATHLETIX <span className="text-[#C6FF45]">PRO</span>
          </span>
        </Link>

        {/* Desktop horizontal nav */}
        <nav className="hidden md:flex items-center gap-1">
          {[
            ...CLIENT_TABS,
            { href: "/client/reports", label: "Reports", icon: FileBarChart },
            { href: "/client/profile", label: "Profile", icon: User },
          ].map((tab) => {
            const active = pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                  active
                    ? "bg-[#C6FF45] text-[#08090B] font-semibold"
                    : "text-[#90949E] hover:text-white hover:bg-[#191C22]"
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/client/reports"
            className="md:hidden p-2 text-[#90949E] hover:text-white"
            title="Reports"
          >
            <FileBarChart className="w-4 h-4" />
          </Link>
          <Link
            href="/client/profile"
            className="md:hidden p-2 text-[#90949E] hover:text-white"
            title="Profile"
          >
            <User className="w-4 h-4" />
          </Link>
          <button
            onClick={handleLogout}
            className="p-2 rounded-lg text-[#90949E] hover:text-white hover:bg-[#191C22] cursor-pointer"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-4 md:p-6">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-xs text-[#90949E]">
            Athlete Portal &bull;{" "}
            <span className="text-white font-medium">
              {profile.full_name || profile.email}
            </span>
          </p>
        </div>
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#272B32] bg-[#08090B]/95 backdrop-blur-md px-2 py-1.5 flex items-center justify-around">
        {CLIENT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-medium transition-colors",
                active ? "text-[#C6FF45]" : "text-[#90949E]"
              )}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
