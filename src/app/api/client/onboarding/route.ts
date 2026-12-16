import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthorizationError, requireUser } from "@/lib/permissions/guards";
import {
  computeFitnessAssessment,
  computeOnboardingCompletionPct,
  getMissingFieldsForProgramme,
  type OnboardingAthleteSnapshot,
} from "@/lib/calculations/onboarding";

const onboardingUpdateSchema = z.object({
  action: z.enum(["SKIP", "SAVE_STEP", "COMPLETE", "PROGRAMME_COMPLETE"]),
  programme: z.enum(["DIET", "WORKOUT", "PROGRESS"]).optional(),
  onboarding_step: z.coerce.number().int().min(1).max(6).optional(),
  data: z.record(z.string(), z.unknown()).optional(),
});

function mapDietaryToFoodPref(detail?: string) {
  if (detail === "VEGETARIAN") {
    return { food_preference: "VEGETARIAN", allow_eggs: false, allow_dairy: true };
  }
  if (detail === "VEGETARIAN_EGGS") {
    return { food_preference: "EGGETARIAN", allow_eggs: true, allow_dairy: true };
  }
  if (detail === "VEGAN") {
    return { food_preference: "VEGETARIAN", allow_eggs: false, allow_dairy: false };
  }
  return { food_preference: "NON_VEGETARIAN", allow_eggs: true, allow_dairy: true };
}

export async function GET() {
  try {
    const ctx = await requireUser();
    const { data: athlete, error } = await ctx.supabase
      .from("athletes")
      .select("*")
      .eq("profile_id", ctx.userId)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (!athlete) {
      return NextResponse.json({
        athlete: null,
        completionPct: 0,
        missingByProgramme: { DIET: [], WORKOUT: [], PROGRESS: [] },
        assessment: null,
      });
    }

    const snap = athlete as OnboardingAthleteSnapshot;
    return NextResponse.json({
      athlete,
      completionPct: computeOnboardingCompletionPct(snap),
      missingByProgramme: {
        DIET: getMissingFieldsForProgramme(snap, "DIET"),
        WORKOUT: getMissingFieldsForProgramme(snap, "WORKOUT"),
        PROGRESS: getMissingFieldsForProgramme(snap, "PROGRESS"),
      },
      assessment: computeFitnessAssessment(snap),
    });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to load onboarding profile" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireUser();
    const body = await request.json();
    const parsed = onboardingUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid onboarding payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { data: athlete } = await ctx.supabase
      .from("athletes")
      .select("*")
      .eq("profile_id", ctx.userId)
      .maybeSingle();

    if (!athlete) {
      return NextResponse.json(
        { error: "Athlete profile not found for this account." },
        { status: 404 }
      );
    }

    if (parsed.data.action === "SKIP") {
      const { data: updated, error } = await ctx.supabase
        .from("athletes")
        .update({
          onboarding_status:
            athlete.onboarding_status === "COMPLETED" ? "COMPLETED" : "SKIPPED",
        })
        .eq("id", athlete.id)
        .select()
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ athlete: updated });
    }

    const raw = parsed.data.data ?? {};
    const allowedFields = [
      "full_name",
      "date_of_birth",
      "sex",
      "contact_phone",
      "contact_email",
      "location",
      "height_cm",
      "current_weight_kg",
      "target_weight_kg",
      "waist_cm",
      "hip_cm",
      "chest_cm",
      "body_fat_pct",
      "fitness_goal",
      "target_timeline_weeks",
      "fitness_experience",
      "dietary_preference_detail",
      "preferred_cuisine",
      "south_indian_preference",
      "daily_food_budget_inr",
      "food_allergies",
      "food_dislikes",
      "food_restrictions",
      "meal_frequency",
      "meal_timings",
      "food_availability",
      "cooking_facilities",
      "occupation",
      "activity_level",
      "avg_sleep_hours",
      "preferred_workout_time",
      "workout_location",
      "training_days_per_week",
      "health_conditions",
      "injuries_restrictions",
    ];

    const sanitized: Record<string, unknown> = {};
    for (const k of allowedFields) {
      if (k in raw && raw[k] !== undefined && raw[k] !== "") {
        sanitized[k] = raw[k];
      }
    }

    // Separate body-measurement-only fields from `athletes` columns
    const waistCm = sanitized.waist_cm ? Number(sanitized.waist_cm) : null;
    const chestCm = sanitized.chest_cm ? Number(sanitized.chest_cm) : null;
    const bodyFatPct = sanitized.body_fat_pct
      ? Number(sanitized.body_fat_pct)
      : null;
    delete sanitized.waist_cm;
    delete sanitized.chest_cm;
    delete sanitized.body_fat_pct;

    if (typeof sanitized.dietary_preference_detail === "string") {
      Object.assign(
        sanitized,
        mapDietaryToFoodPref(sanitized.dietary_preference_detail)
      );
    }

    if (parsed.data.action === "COMPLETE") {
      sanitized.onboarding_status = "COMPLETED";
      sanitized.onboarding_completed_at = new Date().toISOString();
      sanitized.onboarding_step = 6;
      sanitized.assessment_status = "PENDING_REVIEW";
    } else if (parsed.data.action === "SAVE_STEP") {
      sanitized.onboarding_status =
        athlete.onboarding_status === "COMPLETED" ? "COMPLETED" : "IN_PROGRESS";
      if (parsed.data.onboarding_step) {
        sanitized.onboarding_step = parsed.data.onboarding_step;
      }
    }

    // Compute updated fitness assessment on server
    const mergedSnapshot = {
      ...athlete,
      ...sanitized,
    } as OnboardingAthleteSnapshot;

    const assessment = computeFitnessAssessment(mergedSnapshot);
    if (assessment.bmi !== null) sanitized.computed_bmi = assessment.bmi;
    if (assessment.targets) {
      sanitized.computed_bmr = assessment.targets.bmrKcal;
      sanitized.computed_tdee = assessment.targets.tdeeKcal;
      sanitized.computed_calories = assessment.targets.targetCalories;
      sanitized.computed_protein_g = assessment.targets.proteinGrams;
      sanitized.computed_carbs_g = assessment.targets.carbsGrams;
      sanitized.computed_fat_g = assessment.targets.fatGrams;
    }

    // Server-side verification if completing a specific programme
    if (parsed.data.action === "PROGRAMME_COMPLETE" && parsed.data.programme) {
      const stillMissing = getMissingFieldsForProgramme(
        mergedSnapshot,
        parsed.data.programme
      );
      if (stillMissing.length > 0) {
        return NextResponse.json(
          {
            error: "Required fields are still missing for this programme.",
            missingFields: stillMissing,
          },
          { status: 400 }
        );
      }
    }

    const { data: updated, error } = await ctx.supabase
      .from("athletes")
      .update(sanitized)
      .eq("id", athlete.id)
      .select()
      .single();

    if (error || !updated) {
      return NextResponse.json(
        { error: error?.message ?? "Update failed" },
        { status: 400 }
      );
    }

    // Record body measurement if weight or body metrics were provided
    if (sanitized.current_weight_kg || waistCm || chestCm || bodyFatPct) {
      const weightVal = Number(
        sanitized.current_weight_kg ?? athlete.current_weight_kg ?? 0
      );
      if (weightVal > 20) {
        await ctx.supabase.from("body_measurements").insert({
          athlete_id: athlete.id,
          weight_kg: weightVal,
          height_cm: Number(
            sanitized.height_cm ?? athlete.height_cm ?? 0
          ) || null,
          waist_cm: waistCm,
          chest_cm: chestCm,
          body_fat_pct: bodyFatPct,
          notes: "Recorded via Client Onboarding / Profile Completion",
          recorded_by: ctx.userId,
        });
      }
    }

    // Log profile update history
    await ctx.supabase.from("athlete_profile_history").insert({
      athlete_id: athlete.id,
      updated_by: ctx.userId,
      change_source: parsed.data.action,
      changed_fields: sanitized,
    });

    const snap = updated as OnboardingAthleteSnapshot;
    return NextResponse.json({
      athlete: updated,
      completionPct: computeOnboardingCompletionPct(snap),
      missingByProgramme: {
        DIET: getMissingFieldsForProgramme(snap, "DIET"),
        WORKOUT: getMissingFieldsForProgramme(snap, "WORKOUT"),
        PROGRESS: getMissingFieldsForProgramme(snap, "PROGRESS"),
      },
      assessment: computeFitnessAssessment(snap),
    });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to save onboarding profile" },
      { status: 500 }
    );
  }
}
