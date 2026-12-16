import { NextResponse } from "next/server";
import { AuthorizationError, requireUser } from "@/lib/permissions/guards";

export async function POST(request: Request) {
  try {
    const ctx = await requireUser();
    const body = await request.json();

    const { data, error } = await ctx.supabase
      .from("diet_adherence_logs")
      .insert({
        athlete_id: body.athleteId,
        meal_id: body.mealId ?? null,
        diet_plan_version_id: body.dietPlanVersionId ?? null,
        log_date: body.logDate ?? new Date().toISOString().slice(0, 10),
        meal_category: body.mealCategory,
        status: body.status ?? "COMPLETED",
        substitution_notes: body.substitutionNotes ?? "",
        water_intake_liters: Number(body.waterIntakeLiters ?? 0),
        logged_by: ctx.userId,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ log: data }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to log diet adherence" },
      { status: 500 }
    );
  }
}
