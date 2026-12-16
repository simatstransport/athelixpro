import Link from "next/link";
import { requireUser } from "@/lib/permissions/guards";
import { Card, Badge } from "@/components/shared/ui";
import { WelcomeAssessmentBanner } from "@/components/onboarding/WelcomeAssessmentBanner";
import { computeOnboardingCompletionPct, type OnboardingAthleteSnapshot } from "@/lib/calculations/onboarding";
import { Utensils, Dumbbell, Scale, Calendar, ArrowRight } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ClientDashboardPage() {
  const { supabase, userId, profile } = await requireUser();

  const { data: athlete } = await supabase
    .from("athletes")
    .select("*")
    .eq("profile_id", userId)
    .single();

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

  const [{ data: dietPlan }, { data: workoutPlan }, { data: appointments }] =
    await Promise.all([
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
    ]);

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

      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Ready to train, {(athlete.full_name || "Athlete").split(" ")[0]}
        </h1>
        <p className="text-xs text-[#90949E] mt-0.5">
          Goal: {(athlete.fitness_goal ?? "GENERAL_FITNESS").replace(/_/g, " ")} &bull;{" "}
          {(athlete.food_preference ?? "NON_VEGETARIAN").replace(/_/g, " ")}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Card>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#90949E]">
                Current Weight
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-[#C6FF45]">
                {athlete.current_weight_kg
                  ? `${athlete.current_weight_kg} kg`
                  : "—"}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#191C22] border border-[#272B32] flex items-center justify-center text-[#C6FF45] shrink-0">
              <Scale className="w-5 h-5" />
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#90949E]">
                Training Split
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-white">
                {athlete.training_days_per_week} days/wk
              </p>
              <p className="mt-1 text-xs text-[#90949E]">
                {athlete.session_duration_min} min/session
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#191C22] border border-[#272B32] flex items-center justify-center text-[#C6FF45] shrink-0">
              <Dumbbell className="w-5 h-5" />
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link href="/client/diet" className="block">
          <Card className="hover:border-[#C6FF45]/50 transition-colors h-full">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-[#C6FF45]">
                <Utensils className="w-4 h-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Today&apos;s Diet Plan
                </span>
              </div>
              <ArrowRight className="w-4 h-4 text-[#90949E]" />
            </div>
            {dietPlan ? (
              <>
                <p className="font-semibold text-base">{dietPlan.title}</p>
                <p className="text-xs text-[#90949E] mt-1">
                  Tap to view meal timings, quantities, and log completion.
                </p>
              </>
            ) : (
              <p className="text-sm text-[#90949E]">
                No approved diet plan assigned yet.
              </p>
            )}
          </Card>
        </Link>

        <Link href="/client/workouts" className="block">
          <Card className="hover:border-[#C6FF45]/50 transition-colors h-full">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-[#C6FF45]">
                <Dumbbell className="w-4 h-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Today&apos;s Workout
                </span>
              </div>
              <ArrowRight className="w-4 h-4 text-[#90949E]" />
            </div>
            {workoutPlan ? (
              <>
                <p className="font-semibold text-base">{workoutPlan.title}</p>
                <p className="text-xs text-[#90949E] mt-1">
                  Tap to start your session and log weights &amp; reps.
                </p>
              </>
            ) : (
              <p className="text-sm text-[#90949E]">
                No approved workout plan assigned yet.
              </p>
            )}
          </Card>
        </Link>
      </div>

      <Card>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#C6FF45]" />
            Upcoming Schedule
          </h3>
          <Link
            href="/client/schedule"
            className="text-xs text-[#C6FF45] hover:underline"
          >
            View All
          </Link>
        </div>
        {(appointments ?? []).length === 0 ? (
          <p className="text-xs text-[#90949E]">No upcoming appointments.</p>
        ) : (
          <div className="space-y-2">
            {(appointments ?? []).map((apt) => (
              <div
                key={apt.id}
                className="flex items-center justify-between rounded-xl bg-[#191C22] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-medium text-white">{apt.title}</p>
                  <p className="text-[#90949E]">
                    {new Date(apt.scheduled_at).toLocaleString("en-IN", {
                      timeZone: "Asia/Kolkata",
                    })}
                  </p>
                </div>
                <Badge>{apt.appointment_type}</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
