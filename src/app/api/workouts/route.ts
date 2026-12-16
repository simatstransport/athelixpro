import { NextResponse } from "next/server";
import {
  AuthorizationError,
  logAuditEvent,
  requireAdminOrCoach,
  requireUser,
} from "@/lib/permissions/guards";

export async function GET(request: Request) {
  try {
    const ctx = await requireUser();
    const { searchParams } = new URL(request.url);
    const athleteId = searchParams.get("athleteId");

    const { data: exercises } = await ctx.supabase
      .from("exercises")
      .select("*")
      .order("muscle_group")
      .order("name");

    let plansQuery = ctx.supabase
      .from("workout_plans")
      .select(
        "*, workout_plan_versions(*, workout_days(*, workout_exercise_assignments(*, exercises(*))))"
      )
      .order("created_at", { ascending: false });

    let targetAthleteId = athleteId;
    if (ctx.profile.role === "ATHLETE") {
      const { data: ownAthlete } = await ctx.supabase
        .from("athletes")
        .select("id")
        .eq("profile_id", ctx.userId)
        .maybeSingle();
      if (ownAthlete) {
        targetAthleteId = ownAthlete.id;
      }
    }

    if (targetAthleteId) {
      plansQuery = plansQuery.eq("athlete_id", targetAthleteId);
    }

    const { data: plans, error } = await plansQuery;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      exercises: exercises ?? [],
      plans: plans ?? [],
    });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to fetch workout data" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAdminOrCoach();
    const body = await request.json();

    if (body.action === "CREATE_EXERCISE") {
      const { data: exercise, error } = await ctx.supabase
        .from("exercises")
        .insert({
          name: body.name,
          muscle_group: body.muscle_group,
          secondary_muscles: body.secondary_muscles ?? [],
          equipment: body.equipment ?? "DUMBBELL",
          difficulty_level: body.difficulty_level ?? "INTERMEDIATE",
          instructions: body.instructions ?? "",
          default_sets: Number(body.default_sets ?? 3),
          default_reps: body.default_reps ?? "8-12",
          default_rest_sec: Number(body.default_rest_sec ?? 90),
          media_reference: body.media_reference ?? "",
          is_custom: true,
          created_by: ctx.userId,
        })
        .select()
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ exercise }, { status: 201 });
    }

    if (body.action === "APPROVE_PLAN" && body.workoutPlanId) {
      const { data: plan, error } = await ctx.supabase
        .from("workout_plans")
        .update({
          status: "APPROVED",
          approved_by: ctx.userId,
          approved_at: new Date().toISOString(),
        })
        .eq("id", body.workoutPlanId)
        .select()
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      await logAuditEvent({
        supabase: ctx.supabase,
        actorId: ctx.userId,
        actorRole: ctx.profile.role,
        action: "APPROVE_WORKOUT_PLAN",
        resourceTable: "workout_plans",
        resourceId: plan.id,
        athleteId: plan.athlete_id,
      });

      return NextResponse.json({ plan });
    }

    const {
      athleteId,
      title,
      fitnessGoal,
      trainingExperience,
      trainingDaysPerWeek,
      sessionDurationMin,
      availableEquipment,
      trainingSplit,
      days,
      publishImmediately,
    } = body;

    const status = publishImmediately ? "APPROVED" : "DRAFT";

    const { data: plan, error: planErr } = await ctx.supabase
      .from("workout_plans")
      .insert({
        athlete_id: athleteId,
        title: title || "Personalized Training Program",
        fitness_goal: fitnessGoal,
        training_experience: trainingExperience,
        training_days_per_week: trainingDaysPerWeek,
        session_duration_min: sessionDurationMin,
        available_equipment: availableEquipment,
        status,
        created_by: ctx.userId,
        ...(publishImmediately
          ? { approved_by: ctx.userId, approved_at: new Date().toISOString() }
          : {}),
      })
      .select()
      .single();

    if (planErr || !plan) {
      return NextResponse.json(
        { error: planErr?.message ?? "Failed to create workout plan" },
        { status: 400 }
      );
    }

    const { data: version, error: verErr } = await ctx.supabase
      .from("workout_plan_versions")
      .insert({
        workout_plan_id: plan.id,
        version_number: 1,
        training_split: trainingSplit || "Custom Split",
        created_by: ctx.userId,
        ...(publishImmediately
          ? { approved_by: ctx.userId, approved_at: new Date().toISOString() }
          : {}),
      })
      .select()
      .single();

    if (verErr || !version) {
      return NextResponse.json(
        { error: verErr?.message ?? "Failed to create workout version" },
        { status: 400 }
      );
    }

    await ctx.supabase
      .from("workout_plans")
      .update({ current_version_id: version.id })
      .eq("id", plan.id);

    for (const day of days ?? []) {
      const { data: createdDay } = await ctx.supabase
        .from("workout_days")
        .insert({
          workout_plan_version_id: version.id,
          day_of_week: day.dayOfWeek,
          day_name: day.dayName,
          training_title: day.trainingTitle,
          target_muscle_groups: day.targetMuscleGroups ?? [],
          is_rest_day: Boolean(day.isRestDay),
          warmup_notes: day.warmupNotes ?? "",
          cooldown_notes: day.cooldownNotes ?? "",
        })
        .select()
        .single();

      if (createdDay && Array.isArray(day.exercises) && day.exercises.length > 0) {
        await ctx.supabase.from("workout_exercise_assignments").insert(
          day.exercises.map(
            (
              ex: {
                exerciseId: string;
                sets: number;
                repRange: string;
                restSeconds: number;
                coachingInstructions?: string;
              },
              idx: number
            ) => ({
              workout_day_id: createdDay.id,
              exercise_id: ex.exerciseId,
              sort_order: idx + 1,
              sets: ex.sets,
              rep_range: ex.repRange,
              rest_seconds: ex.restSeconds,
              coaching_instructions: ex.coachingInstructions ?? "",
            })
          )
        );
      }
    }

    await logAuditEvent({
      supabase: ctx.supabase,
      actorId: ctx.userId,
      actorRole: ctx.profile.role,
      action: "CREATE_WORKOUT_PLAN",
      resourceTable: "workout_plans",
      resourceId: plan.id,
      athleteId,
      metadata: { status },
    });

    return NextResponse.json({ plan, version }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to create workout plan" },
      { status: 500 }
    );
  }
}
