import { requireUser } from "@/lib/permissions/guards";
import { Card, Badge } from "@/components/shared/ui";
import { formatCurrencyINR } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ClientProfilePage() {
  const { supabase, userId, profile } = await requireUser();
  const { data: athlete } = await supabase
    .from("athletes")
    .select("*")
    .eq("profile_id", userId)
    .single();

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold tracking-tight">My Profile</h1>
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-base font-semibold">
              {athlete?.full_name ?? profile.full_name}
            </p>
            <p className="text-xs text-[#90949E]">{profile.email}</p>
          </div>
          <Badge variant="lime">{profile.role}</Badge>
        </div>

        {athlete && (
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#272B32] text-xs">
            <div>
              <p className="text-[#90949E]">Fitness Goal</p>
              <p className="font-semibold text-white mt-0.5">
                {athlete.fitness_goal.replace(/_/g, " ")}
              </p>
            </div>
            <div>
              <p className="text-[#90949E]">Diet Preference</p>
              <p className="font-semibold text-white mt-0.5">
                {athlete.food_preference.replace(/_/g, " ")} (
                {formatCurrencyINR(athlete.daily_food_budget_inr)}/day)
              </p>
            </div>
            <div>
              <p className="text-[#90949E]">Height / Weight</p>
              <p className="font-semibold text-white mt-0.5">
                {athlete.height_cm ?? "—"} cm /{" "}
                {athlete.current_weight_kg ?? "—"} kg
              </p>
            </div>
            <div>
              <p className="text-[#90949E]">Training Schedule</p>
              <p className="font-semibold text-white mt-0.5">
                {athlete.training_days_per_week} days/wk &bull;{" "}
                {athlete.session_duration_min} min
              </p>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
