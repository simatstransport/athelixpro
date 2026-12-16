import { NextResponse } from "next/server";
import { AuthorizationError, requireUser } from "@/lib/permissions/guards";

export async function GET(request: Request) {
  try {
    const ctx = await requireUser();
    const { searchParams } = new URL(request.url);
    const athleteId = searchParams.get("athleteId");

    let query = ctx.supabase
      .from("exercise_performance_logs")
      .select("*, exercises(name, muscle_group)")
      .order("log_date", { ascending: false })
      .limit(100);

    if (athleteId) {
      query = query.eq("athlete_id", athleteId);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ logs: data ?? [] });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to fetch workout logs" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireUser();
    const body = await request.json();

    const {
      athleteId,
      workoutDayId,
      trainingTitle,
      exercises,
      notes,
    } = body;

    const today = new Date().toISOString().slice(0, 10);

    const { data: session, error: sessionErr } = await ctx.supabase
      .from("workout_sessions")
      .insert({
        athlete_id: athleteId,
        workout_day_id: workoutDayId ?? null,
        session_date: today,
        training_title: trainingTitle || "Daily Training Session",
        status: "COMPLETED",
        started_at: new Date().toISOString(),
        completed_at: new Date().toISOString(),
        notes: notes ?? "",
      })
      .select()
      .single();

    if (sessionErr || !session) {
      return NextResponse.json(
        { error: sessionErr?.message ?? "Failed to create session" },
        { status: 400 }
      );
    }

    const list = Array.isArray(exercises) ? exercises : [];
    const completedCount = list.filter(
      (e: { isCompleted?: boolean }) => e.isCompleted
    ).length;
    const pct =
      list.length > 0 ? Math.round((completedCount / list.length) * 100) : 100;

    if (list.length > 0) {
      await ctx.supabase.from("exercise_performance_logs").insert(
        list.map(
          (ex: {
            assignmentId?: string;
            exerciseId: string;
            plannedSets: number;
            completedSets: number;
            plannedReps: string;
            actualReps: string;
            weightLiftedKg: number;
            isCompleted: boolean;
            notes?: string;
          }) => ({
            workout_session_id: session.id,
            assignment_id: ex.assignmentId ?? null,
            exercise_id: ex.exerciseId,
            athlete_id: athleteId,
            log_date: today,
            planned_sets: ex.plannedSets,
            completed_sets: ex.completedSets,
            planned_reps: ex.plannedReps,
            actual_reps: ex.actualReps,
            weight_lifted_kg: ex.weightLiftedKg,
            is_completed: ex.isCompleted,
            notes: ex.notes ?? "",
          })
        )
      );
    }

    await ctx.supabase.from("workout_logs").insert({
      workout_session_id: session.id,
      athlete_id: athleteId,
      total_exercises: list.length,
      completed_exercises: completedCount,
      completion_pct: pct,
      notes: notes ?? "",
    });

    await ctx.supabase.from("workout_completion_logs").insert({
      workout_session_id: session.id,
      athlete_id: athleteId,
      completion_pct: pct,
      verified_by: ctx.userId,
    });

    return NextResponse.json({ session, completionPct: pct }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to log workout performance" },
      { status: 500 }
    );
  }
}
