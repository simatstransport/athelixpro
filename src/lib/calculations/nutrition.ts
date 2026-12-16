import type {
  ActivityLevel,
  FitnessGoal,
  FoodItem,
} from "../../types/database";

export interface NutritionInput {
  weightKg: number;
  heightCm: number;
  ageYears: number;
  sex: "MALE" | "FEMALE" | "OTHER" | "PREFER_NOT_TO_SAY" | null;
  activityLevel: ActivityLevel;
  fitnessGoal: FitnessGoal;
  hasMedicalCondition?: boolean;
}

export interface NutritionTargets {
  bmrKcal: number;
  tdeeKcal: number;
  targetCalories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  isEstimated: boolean;
  requiresClinicalReview: boolean;
  disclaimer: string;
}

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  SEDENTARY: 1.2,
  LIGHT: 1.375,
  MODERATE: 1.55,
  ACTIVE: 1.725,
  VERY_ACTIVE: 1.9,
};

const GOAL_CALORIE_DELTAS: Record<FitnessGoal, number> = {
  MUSCLE_HYPERTROPHY: 300,
  FAT_LOSS: -450,
  STRENGTH_DEVELOPMENT: 250,
  LEAN_MUSCLE_DEVELOPMENT: 150,
  GENERAL_FITNESS: 0,
  ENDURANCE: 200,
  ATHLETIC_PERFORMANCE: 250,
  MAINTENANCE: 0,
};

const GOAL_PROTEIN_G_PER_KG: Record<FitnessGoal, number> = {
  MUSCLE_HYPERTROPHY: 2.0,
  FAT_LOSS: 2.1,
  STRENGTH_DEVELOPMENT: 1.9,
  LEAN_MUSCLE_DEVELOPMENT: 2.0,
  GENERAL_FITNESS: 1.5,
  ENDURANCE: 1.6,
  ATHLETIC_PERFORMANCE: 1.8,
  MAINTENANCE: 1.6,
};

/**
 * Mifflin-St Jeor Equation for BMR + TDEE + Goal-based Macro Targets.
 * Always returns estimated targets; requires coach/professional approval before publishing.
 */
export function calculateNutritionTargets(
  input: NutritionInput
): NutritionTargets {
  const weight = Math.max(30, input.weightKg);
  const height = Math.max(100, input.heightCm);
  const age = Math.max(14, Math.min(90, input.ageYears));

  const base = 10 * weight + 6.25 * height - 5 * age;
  let bmrKcal: number;

  if (input.sex === "MALE") {
    bmrKcal = base + 5;
  } else if (input.sex === "FEMALE") {
    bmrKcal = base - 161;
  } else {
    // Neutral midpoint when sex is unspecified
    bmrKcal = base - 78;
  }

  const multiplier = ACTIVITY_MULTIPLIERS[input.activityLevel] ?? 1.55;
  const tdeeKcal = Math.round(bmrKcal * multiplier);
  const delta = GOAL_CALORIE_DELTAS[input.fitnessGoal] ?? 0;

  // Enforce safe minimum floor
  const minFloor = input.sex === "FEMALE" ? 1200 : 1400;
  const targetCalories = Math.max(minFloor, Math.round(tdeeKcal + delta));

  const proteinPerKg = GOAL_PROTEIN_G_PER_KG[input.fitnessGoal] ?? 1.6;
  const proteinGrams = Math.round(weight * proteinPerKg);
  const proteinCalories = proteinGrams * 4;

  // Fat ~ 25% of target calories (minimum 0.7g/kg for hormonal health)
  const fatGrams = Math.max(
    Math.round(weight * 0.7),
    Math.round((targetCalories * 0.25) / 9)
  );
  const fatCalories = fatGrams * 9;

  const remainingCalories = Math.max(
    200,
    targetCalories - proteinCalories - fatCalories
  );
  const carbsGrams = Math.round(remainingCalories / 4);

  return {
    bmrKcal: Math.round(bmrKcal),
    tdeeKcal,
    targetCalories,
    proteinGrams,
    carbsGrams,
    fatGrams,
    isEstimated: true,
    requiresClinicalReview: Boolean(input.hasMedicalCondition),
    disclaimer: input.hasMedicalCondition
      ? "Clinical nutrition review required: Do not auto-prescribe diets for athletes with active medical conditions."
      : "Estimated nutritional targets via Mifflin-St Jeor. Review and approve before publishing.",
  };
}

export interface ScaledFoodMacros {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  costInr: number;
  grams: number;
}

export function scaleFoodNutrition(
  food: FoodItem,
  quantity: number
): ScaledFoodMacros {
  const baseQty = food.default_quantity > 0 ? food.default_quantity : 1;
  const factor = Math.max(0, quantity) / baseQty;
  const n = food.food_nutrition;
  const baseGrams =
    food.serving_weight_g && food.serving_weight_g > 0
      ? food.serving_weight_g
      : 100;

  return {
    calories: Math.round((n?.calories_kcal ?? 0) * factor),
    protein: Number(((n?.protein_g ?? 0) * factor).toFixed(1)),
    carbs: Number(((n?.carbs_g ?? 0) * factor).toFixed(1)),
    fat: Number(((n?.fat_g ?? 0) * factor).toFixed(1)),
    costInr: Number((food.approx_cost_inr * factor).toFixed(2)),
    grams: Math.round(baseGrams * factor),
  };
}

/**
 * Dynamically calculates nutrition from custom quantity in grams.
 */
export function scaleFoodByGrams(
  food: FoodItem,
  grams: number
): ScaledFoodMacros {
  const baseGrams =
    food.serving_weight_g && food.serving_weight_g > 0
      ? food.serving_weight_g
      : 100;
  const safeGrams = Math.max(0, grams);
  const factor = safeGrams / baseGrams;
  const n = food.food_nutrition;

  return {
    calories: Math.round((n?.calories_kcal ?? 0) * factor),
    protein: Number(((n?.protein_g ?? 0) * factor).toFixed(1)),
    carbs: Number(((n?.carbs_g ?? 0) * factor).toFixed(1)),
    fat: Number(((n?.fat_g ?? 0) * factor).toFixed(1)),
    costInr: Number((food.approx_cost_inr * factor).toFixed(2)),
    grams: Math.round(safeGrams),
  };
}

export function calculateBudgetSummary(dailyCostInr: number) {
  return {
    daily: Number(dailyCostInr.toFixed(2)),
    weekly: Number((dailyCostInr * 7).toFixed(2)),
    monthly: Number((dailyCostInr * 30).toFixed(2)),
  };
}
