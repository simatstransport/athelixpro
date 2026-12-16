import { requireUser } from "@/lib/permissions/guards";
import { AdminOverviewClient } from "@/components/dashboard/AdminOverviewClient";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const { supabase } = await requireUser();

  try {
    const [
      { data: athletes },
      { data: measurements },
      { count: dietPlansCount },
      { data: workoutLogs },
      { data: appointments },
      { data: recentAdherence },
      { count: foodCount },
      { count: exerciseCount },
    ] = await Promise.all([
      supabase
        .from("athletes")
        .select("id, full_name, current_weight_kg, is_archived, fitness_goal"),
      supabase
        .from("body_measurements")
        .select("id, athlete_id, weight_kg, measurement_date")
        .order("measurement_date", { ascending: true }),
      supabase
        .from("diet_plans")
        .select("id", { count: "exact", head: true })
        .eq("status", "APPROVED"),
      supabase
        .from("workout_logs")
        .select("id, completion_pct, created_at")
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("appointments")
        .select("id, title, scheduled_at, appointment_type, status")
        .eq("status", "SCHEDULED")
        .order("scheduled_at", { ascending: true })
        .limit(10),
      supabase
        .from("diet_adherence_logs")
        .select("id, log_date, meal_category, status")
        .order("log_date", { ascending: false })
        .limit(50),
      supabase
        .from("food_database")
        .select("id", { count: "exact", head: true })
        .eq("is_active", true),
      supabase
        .from("exercises")
        .select("id", { count: "exact", head: true }),
    ]);

    return (
      <AdminOverviewClient
        athletes={athletes ?? []}
        measurements={measurements ?? []}
        dietPlansCount={dietPlansCount ?? 0}
        workoutLogs={workoutLogs ?? []}
        appointments={appointments ?? []}
        recentAdherence={recentAdherence ?? []}
        foodCount={foodCount ?? 0}
        exerciseCount={exerciseCount ?? 0}
      />
    );
  } catch {
    return (
      <AdminOverviewClient
        athletes={[]}
        measurements={[]}
        dietPlansCount={0}
        workoutLogs={[]}
        appointments={[]}
        recentAdherence={[]}
        foodCount={0}
        exerciseCount={0}
      />
    );
  }
}
