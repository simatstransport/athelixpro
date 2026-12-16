"use client";

import React, { useMemo, useState } from "react";
import {
  Users,
  Activity,
  Scale,
  Utensils,
  Dumbbell,
  Calendar,
  TrendingUp,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";
import { Card, StatCard, Badge, EmptyState } from "@/components/shared/ui";
import { formatDate } from "@/lib/utils";

interface OverviewProps {
  athletes: {
    id: string;
    full_name: string;
    current_weight_kg: number | null;
    is_archived: boolean;
    fitness_goal: string;
  }[];
  measurements: {
    id: string;
    athlete_id: string;
    weight_kg: number;
    measurement_date: string;
  }[];
  dietPlansCount: number;
  workoutLogs: {
    id: string;
    completion_pct: number;
    created_at: string;
  }[];
  appointments: {
    id: string;
    title: string;
    scheduled_at: string;
    appointment_type: string;
    status: string;
  }[];
  recentAdherence: {
    id: string;
    log_date: string;
    meal_category: string;
    status: string;
  }[];
}

export function AdminOverviewClient({
  athletes,
  measurements,
  dietPlansCount,
  workoutLogs,
  appointments,
  recentAdherence,
}: OverviewProps) {
  const [range, setRange] = useState<"7" | "30" | "90" | "custom">("30");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  const activeAthletes = athletes.filter((a) => !a.is_archived);
  const weights = activeAthletes
    .map((a) => Number(a.current_weight_kg ?? 0))
    .filter((w) => w > 0);
  const avgWeight =
    weights.length > 0
      ? (weights.reduce((s, w) => s + w, 0) / weights.length).toFixed(1)
      : "—";

  const avgWorkoutCompletion =
    workoutLogs.length > 0
      ? Math.round(
          workoutLogs.reduce((s, l) => s + Number(l.completion_pct ?? 0), 0) /
            workoutLogs.length
        )
      : 0;

  const filteredMeasurements = useMemo(() => {
    const now = new Date();
    return measurements.filter((m) => {
      const d = new Date(m.measurement_date);
      if (range === "custom") {
        if (customStart && d < new Date(customStart)) return false;
        if (customEnd && d > new Date(customEnd)) return false;
        return true;
      }
      const days = Number(range);
      const cutoff = new Date(now);
      cutoff.setDate(now.getDate() - days);
      return d >= cutoff;
    });
  }, [measurements, range, customStart, customEnd]);

  const weightChartData = useMemo(() => {
    const byDate = new Map<string, { total: number; count: number }>();
    for (const m of filteredMeasurements) {
      const key = m.measurement_date;
      const cur = byDate.get(key) ?? { total: 0, count: 0 };
      cur.total += Number(m.weight_kg);
      cur.count += 1;
      byDate.set(key, cur);
    }
    return Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, val]) => ({
        date: formatDate(date),
        avgWeight: Number((val.total / val.count).toFixed(1)),
      }));
  }, [filteredMeasurements]);

  const adherenceSummary = useMemo(() => {
    const counts = { COMPLETED: 0, SUBSTITUTED: 0, MISSED: 0 };
    for (const log of recentAdherence) {
      if (log.status in counts) {
        counts[log.status as keyof typeof counts]++;
      }
    }
    return [
      { status: "Completed", count: counts.COMPLETED },
      { status: "Substituted", count: counts.SUBSTITUTED },
      { status: "Missed", count: counts.MISSED },
    ];
  }, [recentAdherence]);

  return (
    <div className="space-y-6">
      {/* Header & Date Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Coach Command Overview
          </h1>
          <p className="text-sm text-[#90949E]">
            Live athlete roster, nutrition adherence, and training telemetry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["7", "30", "90", "custom"] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                range === r
                  ? "bg-[#C6FF45] text-[#08090B] font-semibold"
                  : "bg-[#121419] border border-[#272B32] text-[#90949E] hover:text-white"
              }`}
            >
              {r === "custom" ? "Custom Range" : `${r} Days`}
            </button>
          ))}
          {range === "custom" && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-lg border border-[#272B32] bg-[#121419] px-2.5 py-1 text-xs text-white"
              />
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-lg border border-[#272B32] bg-[#121419] px-2.5 py-1 text-xs text-white"
              />
            </div>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard
          label="Total Athletes"
          value={athletes.length}
          sublabel={`${activeAthletes.length} active`}
          icon={Users}
        />
        <StatCard
          label="Active Athletes"
          value={activeAthletes.length}
          sublabel="Currently coached"
          icon={Activity}
          accent
        />
        <StatCard
          label="Avg Weight"
          value={avgWeight === "—" ? "—" : `${avgWeight} kg`}
          sublabel="Across active roster"
          icon={Scale}
        />
        <StatCard
          label="Active Diet Plans"
          value={dietPlansCount}
          sublabel="Approved TN plans"
          icon={Utensils}
        />
        <StatCard
          label="Workout Completion"
          value={`${avgWorkoutCompletion}%`}
          sublabel={`${workoutLogs.length} logged sessions`}
          icon={Dumbbell}
          accent
        />
        <StatCard
          label="Appointments"
          value={appointments.length}
          sublabel="Upcoming scheduled"
          icon={Calendar}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold">
                Roster Weight Trend
              </h3>
              <p className="text-xs text-[#90949E]">
                Average recorded weight (kg) across selected window
              </p>
            </div>
            <Badge variant="lime">{weightChartData.length} data points</Badge>
          </div>

          {weightChartData.length === 0 ? (
            <EmptyState
              icon={TrendingUp}
              title="No measurement data in range"
              description="Record body measurements for your athletes to visualize weight progression."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weightChartData}>
                  <defs>
                    <linearGradient id="limeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#C6FF45" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#C6FF45" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#272B32" />
                  <XAxis dataKey="date" stroke="#90949E" fontSize={11} />
                  <YAxis
                    stroke="#90949E"
                    fontSize={11}
                    domain={["auto", "auto"]}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#121419",
                      borderColor: "#272B32",
                      borderRadius: "12px",
                      color: "#fff",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="avgWeight"
                    stroke="#C6FF45"
                    strokeWidth={2}
                    fill="url(#limeGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-4">
            <h3 className="text-base font-semibold">Meal Adherence</h3>
            <p className="text-xs text-[#90949E]">
              Recent athlete meal tracking status
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={adherenceSummary}>
                <CartesianGrid strokeDasharray="3 3" stroke="#272B32" />
                <XAxis dataKey="status" stroke="#90949E" fontSize={11} />
                <YAxis stroke="#90949E" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#121419",
                    borderColor: "#272B32",
                    borderRadius: "12px",
                    color: "#fff",
                  }}
                />
                <Bar dataKey="count" fill="#C6FF45" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Upcoming Appointments & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h3 className="text-base font-semibold mb-4">
            Upcoming Appointments
          </h3>
          {appointments.length === 0 ? (
            <p className="text-sm text-[#90949E]">No upcoming appointments.</p>
          ) : (
            <div className="space-y-3">
              {appointments.slice(0, 5).map((apt) => (
                <div
                  key={apt.id}
                  className="flex items-center justify-between rounded-xl border border-[#272B32] bg-[#191C22] px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-white">
                      {apt.title}
                    </p>
                    <p className="text-xs text-[#90949E]">
                      {new Date(apt.scheduled_at).toLocaleString("en-IN")}
                    </p>
                  </div>
                  <Badge variant="lime">{apt.appointment_type}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h3 className="text-base font-semibold mb-4">Recent Meal Logs</h3>
          {recentAdherence.length === 0 ? (
            <p className="text-sm text-[#90949E]">
              No meal adherence logs recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {recentAdherence.slice(0, 5).map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between rounded-xl border border-[#272B32] bg-[#191C22] px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-white">
                      {log.meal_category.replace(/_/g, " ")}
                    </p>
                    <p className="text-xs text-[#90949E]">
                      {formatDate(log.log_date)}
                    </p>
                  </div>
                  <Badge
                    variant={
                      log.status === "COMPLETED"
                        ? "success"
                        : log.status === "SUBSTITUTED"
                          ? "warning"
                          : "danger"
                    }
                  >
                    {log.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
