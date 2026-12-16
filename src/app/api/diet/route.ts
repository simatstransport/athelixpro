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

    const { data: foods } = await ctx.supabase
      .from("food_database")
      .select("*, food_nutrition(*)")
      .eq("is_active", true)
      .order("name");

    let plansQuery = ctx.supabase
      .from("diet_plans")
      .select(
        "*, diet_plan_versions(*, meals(*, meal_food_items(*)))"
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
      foods: foods ?? [],
      plans: plans ?? [],
    });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to fetch diet data" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAdminOrCoach();
    const body = await request.json();

    // Action: approve existing plan
    if (body.action === "APPROVE_PLAN" && body.dietPlanId) {
      const { data: plan, error } = await ctx.supabase
        .from("diet_plans")
        .update({
          status: "APPROVED",
          approved_by: ctx.userId,
          approved_at: new Date().toISOString(),
        })
        .eq("id", body.dietPlanId)
        .select()
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      await logAuditEvent({
        supabase: ctx.supabase,
        actorId: ctx.userId,
        actorRole: ctx.profile.role,
        action: "APPROVE_DIET_PLAN",
        resourceTable: "diet_plans",
        resourceId: plan.id,
        athleteId: plan.athlete_id,
      });

      return NextResponse.json({ plan });
    }

    // Action: add custom food
    if (body.action === "CREATE_FOOD") {
      const { data: food, error: foodErr } = await ctx.supabase
        .from("food_database")
        .insert({
          name: body.name,
          local_name_tamil: body.local_name_tamil ?? "",
          category: body.category ?? "SNACK",
          food_type: body.food_type ?? "VEG",
          contains_dairy: Boolean(body.contains_dairy),
          contains_egg: Boolean(body.contains_egg),
          serving_size: body.serving_size ?? "100g",
          serving_weight_g: Number(body.serving_weight_g ?? 100),
          piece_weight_g: body.piece_weight_g ? Number(body.piece_weight_g) : null,
          meal_categories:
            Array.isArray(body.meal_categories) && body.meal_categories.length > 0
              ? body.meal_categories
              : [body.category ?? "LUNCH"],
          default_quantity: Number(body.default_quantity ?? 100),
          default_unit: body.default_unit ?? "g",
          cooking_method: body.cooking_method ?? "Home-cooked",
          approx_cost_inr: Number(body.approx_cost_inr ?? 20),
          budget_tier: body.budget_tier ?? "ECONOMICAL",
          nutrition_data_source: "Coach Custom Entry",
          is_estimate: true,
          created_by: ctx.userId,
        })
        .select()
        .single();

      if (foodErr || !food) {
        return NextResponse.json(
          { error: foodErr?.message ?? "Failed to create food" },
          { status: 400 }
        );
      }

      await ctx.supabase.from("food_nutrition").insert({
        food_id: food.id,
        calories_kcal: Number(body.calories_kcal ?? 0),
        protein_g: Number(body.protein_g ?? 0),
        carbs_g: Number(body.carbs_g ?? 0),
        fat_g: Number(body.fat_g ?? 0),
      });

      return NextResponse.json({ food }, { status: 201 });
    }

    // Default Action: Create new diet plan (always starts as DRAFT, versioned)
    const {
      athleteId,
      title,
      fitnessGoal,
      foodPreference,
      dailyBudgetInr,
      budgetTier,
      targets,
      meals,
      publishImmediately,
    } = body;

    const status = publishImmediately ? "APPROVED" : "DRAFT";

    const { data: plan, error: planErr } = await ctx.supabase
      .from("diet_plans")
      .insert({
        athlete_id: athleteId,
        title: title || "Personalized Tamil Nadu Diet Plan",
        fitness_goal: fitnessGoal,
        food_preference: foodPreference,
        daily_budget_inr: dailyBudgetInr,
        budget_tier: budgetTier,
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
        { error: planErr?.message ?? "Failed to create diet plan" },
        { status: 400 }
      );
    }

    const totalCost = (meals ?? []).reduce(
      (sum: number, m: { items?: { costInr?: number }[] }) =>
        sum +
        (m.items ?? []).reduce(
          (s: number, it: { costInr?: number }) => s + Number(it.costInr ?? 0),
          0
        ),
      0
    );

    const { data: version, error: verErr } = await ctx.supabase
      .from("diet_plan_versions")
      .insert({
        diet_plan_id: plan.id,
        version_number: 1,
        bmr_kcal: targets.bmrKcal,
        tdee_kcal: targets.tdeeKcal,
        estimated_calories: targets.targetCalories,
        estimated_protein_g: targets.proteinGrams,
        estimated_carbs_g: targets.carbsGrams,
        estimated_fat_g: targets.fatGrams,
        target_calories: targets.targetCalories,
        target_protein_g: targets.proteinGrams,
        target_carbs_g: targets.carbsGrams,
        target_fat_g: targets.fatGrams,
        is_professionally_approved_targets: Boolean(publishImmediately),
        total_estimated_cost_inr: Number(totalCost.toFixed(2)),
        created_by: ctx.userId,
      })
      .select()
      .single();

    if (verErr || !version) {
      return NextResponse.json(
        { error: verErr?.message ?? "Failed to create diet version" },
        { status: 400 }
      );
    }

    await ctx.supabase
      .from("diet_plans")
      .update({ current_version_id: version.id })
      .eq("id", plan.id);

    for (const meal of meals ?? []) {
      const { data: createdMeal } = await ctx.supabase
        .from("meals")
        .insert({
          diet_plan_version_id: version.id,
          meal_category: meal.mealCategory,
          meal_time: meal.mealTime,
          sort_order: meal.sortOrder,
          instructions: meal.instructions ?? "",
        })
        .select()
        .single();

      if (createdMeal && Array.isArray(meal.items) && meal.items.length > 0) {
        const rowsWithGrams = meal.items.map(
          (
            it: {
              foodId?: string;
              foodName?: string;
              quantity: number;
              quantityGrams?: number;
              unit: string;
              calories: number;
              protein: number;
              carbs: number;
              fat: number;
              costInr: number;
              preparationNotes?: string;
            },
            idx: number
          ) => ({
            meal_id: createdMeal.id,
            food_id: it.foodId ?? null,
            custom_food_name: it.foodName ?? null,
            quantity: it.quantity,
            quantity_grams: it.quantityGrams ?? it.quantity,
            unit: it.unit,
            calories_kcal: it.calories,
            protein_g: it.protein,
            carbs_g: it.carbs,
            fat_g: it.fat,
            estimated_cost_inr: it.costInr,
            preparation_notes: it.preparationNotes ?? "",
            sort_order: idx + 1,
          })
        );

        const { error: itemErr } = await ctx.supabase
          .from("meal_food_items")
          .insert(rowsWithGrams);

        if (itemErr) {
          const rowsWithoutGrams = rowsWithGrams.map(
            (row: Record<string, unknown>) => {
              const { quantity_grams: _q, ...rest } = row;
              return rest;
            }
          );
          await ctx.supabase.from("meal_food_items").insert(rowsWithoutGrams);
        }
      }
    }

    await logAuditEvent({
      supabase: ctx.supabase,
      actorId: ctx.userId,
      actorRole: ctx.profile.role,
      action: "CREATE_DIET_PLAN",
      resourceTable: "diet_plans",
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
      { error: "Failed to save diet plan" },
      { status: 500 }
    );
  }
}
