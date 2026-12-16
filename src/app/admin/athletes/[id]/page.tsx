import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/permissions/guards";
import { Card, Badge } from "@/components/shared/ui";
import { calculateAge, formatCurrencyINR, formatDate } from "@/lib/utils";
import { ArrowLeft, Utensils, Dumbbell, Scale, ShieldAlert } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AthleteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, profile } = await requireUser();

  const [
    { data: athlete },
    { data: measurements },
    { data: dietPlans },
    { data: workoutPlans },
    { data: consents },
  ] = await Promise.all([
    supabase.from("athletes").select("*").eq("id", id).single(),
    supabase
      .from("body_measurements")
      .select("*")
      .eq("athlete_id", id)
      .order("measurement_date", { ascending: false })
      .limit(10),
    supabase
      .from("diet_plans")
      .select("id, title, status, daily_budget_inr, created_at")
      .eq("athlete_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("workout_plans")
      .select("id, title, status, training_days_per_week, created_at")
      .eq("athlete_id", id)
      .order("created_at", { ascending: false }),
    supabase.from("athlete_consents").select("*").eq("athlete_id", id),
  ]);

  if (!athlete) {
    notFound();
  }

  const age = calculateAge(athlete.date_of_birth);
  const canViewMedicalLink = profile.role !== "ATHLETE";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/athletes"
            className="p-2 rounded-xl border border-[#272B32] bg-[#121419] text-[#90949E] hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {athlete.full_name}
            </h1>
            <p className="text-xs text-[#90949E]">
              Started {formatDate(athlete.start_date)} &bull;{" "}
              {athlete.fitness_goal.replace(/_/g, " ")}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/admin/diet?athleteId=${athlete.id}`}
            className="inline-flex items-center gap-2 rounded-xl bg-[#C6FF45] text-[#08090B] font-semibold text-xs px-4 py-2"
          >
            <Utensils className="w-3.5 h-3.5" />
            Manage Diet
          </Link>
          <Link
            href={`/admin/workouts?athleteId=${athlete.id}`}
            className="inline-flex items-center gap-2 rounded-xl border border-[#272B32] bg-[#121419] text-white font-medium text-xs px-4 py-2 hover:bg-[#191C22]"
          >
            <Dumbbell className="w-3.5 h-3.5" />
            Manage Workouts
          </Link>
          {canViewMedicalLink && (
            <Link
              href={`/admin/medicine-tracker?athleteId=${athlete.id}`}
              className="inline-flex items-center gap-2 rounded-xl border border-[#C6FF45]/30 bg-[#C6FF45]/10 text-[#C6FF45] font-medium text-xs px-4 py-2"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Medicine Tracker
            </Link>
          )}
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <p className="text-xs text-[#90949E]">Weight / Height</p>
          <p className="text-xl font-bold mt-1">
            {athlete.current_weight_kg ?? "—"} kg /{" "}
            {athlete.height_cm ?? "—"} cm
          </p>
          <p className="text-xs text-[#90949E] mt-1">
            {age ? `${age} yrs` : "Age unset"} &bull; {athlete.sex ?? "—"}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-[#90949E]">Diet &amp; Budget</p>
          <p className="text-xl font-bold mt-1 text-[#C6FF45]">
            {formatCurrencyINR(athlete.daily_food_budget_inr)}/day
          </p>
          <p className="text-xs text-[#90949E] mt-1">
            {athlete.food_preference.replace(/_/g, " ")}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-[#90949E]">Training Split</p>
          <p className="text-xl font-bold mt-1">
            {athlete.training_days_per_week} days/wk
          </p>
          <p className="text-xs text-[#90949E] mt-1">
            {athlete.session_duration_min} min &bull;{" "}
            {athlete.fitness_experience}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-[#90949E]">Consents Recorded</p>
          <p className="text-xl font-bold mt-1">
            {(consents ?? []).filter((c) => c.granted).length}
          </p>
          <p className="text-xs text-[#90949E] mt-1">
            Injuries: {athlete.injuries_restrictions || "None"}
          </p>
        </Card>
      </div>

      {/* Measurements & Plans */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-base flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#C6FF45]" />
              Recent Measurements
            </h3>
            <Link
              href={`/admin/progress?athleteId=${athlete.id}`}
              className="text-xs text-[#C6FF45] hover:underline"
            >
              View All
            </Link>
          </div>
          {(measurements ?? []).length === 0 ? (
            <p className="text-sm text-[#90949E]">No measurements logged.</p>
          ) : (
            <div className="space-y-2.5">
              {(measurements ?? []).slice(0, 5).map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-xl bg-[#191C22] px-3.5 py-2.5 text-sm"
                >
                  <span className="text-[#90949E]">
                    {formatDate(m.measurement_date)}
                  </span>
                  <span className="font-semibold text-white">
                    {m.weight_kg} kg{" "}
                    {m.body_fat_pct ? `(${m.body_fat_pct}% BF)` : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h3 className="font-semibold text-base mb-4">Diet Plans</h3>
          {(dietPlans ?? []).length === 0 ? (
            <p className="text-sm text-[#90949E]">No diet plans created.</p>
          ) : (
            <div className="space-y-2.5">
              {(dietPlans ?? []).map((dp) => (
                <div
                  key={dp.id}
                  className="flex items-center justify-between rounded-xl bg-[#191C22] px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-sm font-medium text-white">{dp.title}</p>
                    <p className="text-xs text-[#90949E]">
                      {formatCurrencyINR(dp.daily_budget_inr)}/day
                    </p>
                  </div>
                  <Badge variant={dp.status === "APPROVED" ? "lime" : "default"}>
                    {dp.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h3 className="font-semibold text-base mb-4">Workout Plans</h3>
          {(workoutPlans ?? []).length === 0 ? (
            <p className="text-sm text-[#90949E]">No workout plans created.</p>
          ) : (
            <div className="space-y-2.5">
              {(workoutPlans ?? []).map((wp) => (
                <div
                  key={wp.id}
                  className="flex items-center justify-between rounded-xl bg-[#191C22] px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-sm font-medium text-white">{wp.title}</p>
                    <p className="text-xs text-[#90949E]">
                      {wp.training_days_per_week} days/wk
                    </p>
                  </div>
                  <Badge variant={wp.status === "APPROVED" ? "lime" : "default"}>
                    {wp.status}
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
