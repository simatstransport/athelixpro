import { requireUser } from "@/lib/permissions/guards";
import { Card } from "@/components/shared/ui";
import { WelcomeAssessmentBanner } from "@/components/onboarding/WelcomeAssessmentBanner";
import { ClientBentoDashboard } from "@/components/dashboard/ClientBentoDashboard";
import {
  computeOnboardingCompletionPct,
  type OnboardingAthleteSnapshot,
} from "@/lib/calculations/onboarding";

export const dynamic = "force-dynamic";

const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default async function ClientDashboardPage() {
  const { supabase, userId, profile } = await requireUser();

  const { data: athlete } = await supabase
    .from("athletes")
    .select("*")
    .eq("profile_id", userId)
    .maybeSingle();

  if (!athlete) {
    return (
      <Card className="text-center py-12">
        <h2 className="text-lg font-semibold mb-2">
          Welcome, {profile.full_name || profile.email}
        </h2>
        <p className="text-sm text-[#90949E] max-w-md mx-auto">
          Your athlete profile has not been linked yet. Ask your coach to
          assign your Google account email ({profile.email}) to your athlete
          profile.
        </p>
      </Card>
    );
  }

  const [
    { data: dietPlan },
    { data: workoutPlan },
    { data: appointments },
    { data: workoutLogs },
    { data: adherenceLogs },
  ] = await Promise.all([
    supabase
      .from("diet_plans")
      .select("id, title, status, daily_budget_inr")
      .eq("athlete_id", athlete.id)
      .eq("status", "APPROVED")
      .order("approved_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("workout_plans")
      .select("id, title, training_days_per_week")
      .eq("athlete_id", athlete.id)
      .eq("status", "APPROVED")
      .order("approved_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("appointments")
      .select("id, title, scheduled_at, appointment_type")
      .eq("athlete_id", athlete.id)
      .eq("status", "SCHEDULED")
      .order("scheduled_at", { ascending: true })
      .limit(3),
    supabase
      .from("workout_logs")
      .select("completion_pct")
      .eq("athlete_id", athlete.id)
      .order("created_at", { ascending: false })
      .limit(14),
    supabase
      .from("diet_adherence_logs")
      .select("status")
      .eq("athlete_id", athlete.id)
      .order("log_date", { ascending: false })
      .limit(30),
  ]);

  const workoutCompletionPct =
    workoutLogs && workoutLogs.length > 0
      ? Math.round(
          workoutLogs.reduce((s, l) => s + Number(l.completion_pct ?? 0), 0) /
            workoutLogs.length
        )
      : 0;

  const dietAdherencePct =
    adherenceLogs && adherenceLogs.length > 0
      ? Math.round(
          (adherenceLogs.filter((l) => l.status === "COMPLETED").length /
            adherenceLogs.length) *
            100
        )
      : 0;

  // Build 7-day strip centered around today (Mon..Sun of current week in IST)
  const nowIst = new Date(
    new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
  );
  const dayOfWeek = nowIst.getDay();
  const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(nowIst);
  monday.setDate(nowIst.getDate() + diffToMon);

  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return {
      dayLabel: SHORT_DAYS[d.getDay()],
      dateNum: d.getDate(),
      isToday: d.toDateString() === nowIst.toDateString(),
    };
  });

  const completionPct = computeOnboardingCompletionPct(
    athlete as OnboardingAthleteSnapshot
  );

  return (
    <div className="space-y-6">
      <WelcomeAssessmentBanner
        initialStatus={athlete.onboarding_status ?? "NOT_STARTED"}
        assessmentStatus={athlete.assessment_status ?? "PENDING_REVIEW"}
        updateNotes={athlete.admin_update_request_notes}
        completionPct={completionPct}
      />

      <ClientBentoDashboard
        firstName={(athlete.full_name || "Athlete").split(" ")[0]}
        fitnessGoal={athlete.fitness_goal ?? "GENERAL_FITNESS"}
        foodPreference={athlete.food_preference ?? "NON_VEGETARIAN"}
        currentWeightKg={
          athlete.current_weight_kg ? Number(athlete.current_weight_kg) : null
        }
        targetCalories={
          athlete.computed_calories ? Number(athlete.computed_calories) : null
        }
        trainingDaysPerWeek={athlete.training_days_per_week ?? 5}
        sessionDurationMin={athlete.session_duration_min ?? 60}
        workoutCompletionPct={workoutCompletionPct}
        dietAdherencePct={dietAdherencePct}
        dietPlanTitle={dietPlan?.title ?? null}
        workoutPlanTitle={workoutPlan?.title ?? null}
        appointments={appointments ?? []}
        weekDays={weekDays}
      />
    </div>
  );
}
