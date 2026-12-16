import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateNutritionTargets,
  scaleFoodNutrition,
  scaleFoodByGrams,
  calculateBudgetSummary,
} from "../lib/calculations/nutrition";
import {
  filterFoodsForAthlete,
  generateTamilNaduDietDraft,
} from "../lib/calculations/tamil-nadu-diet-generator";
import {
  filterExercisesSafely,
  generateWorkoutDraft,
} from "../lib/calculations/workout-generator";
import {
  computeWeeklyMedicineReport,
  getMondayToSundayBounds,
  getPreviousCompletedWeekBounds,
} from "../lib/calculations/medicine-report";
import {
  computeFitnessAssessment,
  computeOnboardingCompletionPct,
  getMissingFieldsForProgramme,
} from "../lib/calculations/onboarding";
import type { Exercise, FoodItem } from "../types/database";

const SAMPLE_FOODS: FoodItem[] = [
  {
    id: "f1",
    name: "Idli (Steamed Rice & Urad)",
    local_name_tamil: "இட்லி",
    category: "BREAKFAST",
    food_type: "VEG",
    contains_dairy: false,
    contains_egg: false,
    serving_size: "3 idlis",
    serving_weight_g: 150,
    piece_weight_g: 50,
    default_quantity: 3,
    default_unit: "pcs",
    cooking_method: "Steamed",
    approx_cost_inr: 20,
    budget_tier: "ECONOMICAL",
    is_tamil_nadu_staple: true,
    nutrition_data_source: "IFCT 2017",
    is_estimate: false,
    is_active: true,
    food_nutrition: {
      calories_kcal: 195,
      protein_g: 6.2,
      carbs_g: 39,
      fat_g: 0.8,
      fiber_g: 2.5,
      sodium_mg: 180,
    },
  },
  {
    id: "f2",
    name: "Boiled Whole Eggs",
    local_name_tamil: "வேகவைத்த முட்டை",
    category: "PROTEIN",
    food_type: "EGG",
    contains_dairy: false,
    contains_egg: true,
    serving_size: "2 eggs",
    serving_weight_g: 100,
    piece_weight_g: 50,
    default_quantity: 2,
    default_unit: "eggs",
    cooking_method: "Boiled",
    approx_cost_inr: 16,
    budget_tier: "ECONOMICAL",
    is_tamil_nadu_staple: true,
    nutrition_data_source: "IFCT 2017",
    is_estimate: false,
    is_active: true,
    food_nutrition: {
      calories_kcal: 155,
      protein_g: 12.6,
      carbs_g: 1.1,
      fat_g: 10.6,
      fiber_g: 0,
      sodium_mg: 120,
    },
  },
  {
    id: "f3",
    name: "Grilled Chicken Breast",
    local_name_tamil: "சிக்கன்",
    category: "PROTEIN",
    food_type: "NON_VEG",
    contains_dairy: false,
    contains_egg: false,
    serving_size: "150g",
    serving_weight_g: 150,
    default_quantity: 150,
    default_unit: "g",
    cooking_method: "Grilled",
    approx_cost_inr: 65,
    budget_tier: "MODERATE",
    is_tamil_nadu_staple: true,
    nutrition_data_source: "IFCT 2017",
    is_estimate: false,
    is_active: true,
    food_nutrition: {
      calories_kcal: 248,
      protein_g: 46.5,
      carbs_g: 0.5,
      fat_g: 5.4,
      fiber_g: 0,
      sodium_mg: 110,
    },
  },
  {
    id: "f4",
    name: "Fresh Homemade Curd",
    local_name_tamil: "தயிர்",
    category: "LUNCH",
    food_type: "VEG",
    contains_dairy: true,
    contains_egg: false,
    serving_size: "150g",
    serving_weight_g: 150,
    default_quantity: 150,
    default_unit: "g",
    cooking_method: "Cultured",
    approx_cost_inr: 15,
    budget_tier: "ECONOMICAL",
    is_tamil_nadu_staple: true,
    nutrition_data_source: "IFCT 2017",
    is_estimate: false,
    is_active: true,
    food_nutrition: {
      calories_kcal: 98,
      protein_g: 5.2,
      carbs_g: 7,
      fat_g: 5,
      fiber_g: 0,
      sodium_mg: 80,
    },
  },
];

const SAMPLE_EXERCISES: Exercise[] = [
  {
    id: "e1",
    name: "Barbell Bench Press",
    muscle_group: "CHEST",
    secondary_muscles: ["TRICEPS"],
    equipment: "BARBELL",
    difficulty_level: "INTERMEDIATE",
    instructions: "Press barbell smoothly",
    default_sets: 4,
    default_reps: "6-10",
    default_rest_sec: 120,
    media_reference: "",
    is_custom: false,
  },
  {
    id: "e2",
    name: "Barbell Back Squat",
    muscle_group: "LEGS",
    secondary_muscles: ["CORE"],
    equipment: "BARBELL",
    difficulty_level: "INTERMEDIATE",
    instructions: "Squat to parallel",
    default_sets: 4,
    default_reps: "6-10",
    default_rest_sec: 150,
    media_reference: "",
    is_custom: false,
  },
  {
    id: "e3",
    name: "Lat Pulldown",
    muscle_group: "BACK",
    secondary_muscles: ["BICEPS"],
    equipment: "CABLE",
    difficulty_level: "BEGINNER",
    instructions: "Pull bar to upper chest",
    default_sets: 4,
    default_reps: "8-12",
    default_rest_sec: 90,
    media_reference: "",
    is_custom: false,
  },
];

test("Nutrition Engine: Mifflin-St Jeor BMR & TDEE calculation", () => {
  const res = calculateNutritionTargets({
    weightKg: 70,
    heightCm: 175,
    ageYears: 25,
    sex: "MALE",
    activityLevel: "MODERATE",
    fitnessGoal: "MUSCLE_HYPERTROPHY",
  });
  assert.equal(res.bmrKcal, 1674);
  assert.equal(res.tdeeKcal, 2594);
  assert.equal(res.targetCalories, 2894);
  assert.equal(res.proteinGrams, 140);
  assert.equal(res.isEstimated, true);
});

test("Food Scaling & Budget Calculations", () => {
  const scaled = scaleFoodNutrition(SAMPLE_FOODS[0], 6); // 2x default (3 pcs)
  assert.equal(scaled.calories, 390);
  assert.equal(scaled.protein, 12.4);
  assert.equal(scaled.costInr, 40);

  // Gram-based scaling: 50g of Idli (1/3 of 150g serving) -> 65 kcal
  const byGrams = scaleFoodByGrams(SAMPLE_FOODS[0], 50);
  assert.equal(byGrams.grams, 50);
  assert.equal(byGrams.calories, 65);

  const budget = calculateBudgetSummary(150);
  assert.equal(budget.weekly, 1050);
  assert.equal(budget.monthly, 4500);
});

test("Tamil Nadu Food Filtering: Strictly respects Vegetarian + No Eggs + No Dairy", () => {
  const vegNoEggNoDairy = filterFoodsForAthlete(SAMPLE_FOODS, {
    foodPreference: "VEGETARIAN",
    allowEggs: false,
    allowDairy: false,
  });
  assert.equal(vegNoEggNoDairy.length, 1);
  assert.equal(vegNoEggNoDairy[0].id, "f1");
});

test("Tamil Nadu Diet Generator produces editable draft within budget", () => {
  const targets = calculateNutritionTargets({
    weightKg: 68,
    heightCm: 170,
    ageYears: 24,
    sex: "MALE",
    activityLevel: "MODERATE",
    fitnessGoal: "FAT_LOSS",
  });

  const draft = generateTamilNaduDietDraft({
    allFoods: SAMPLE_FOODS,
    targets,
    foodPreference: "NON_VEGETARIAN",
    allowEggs: true,
    allowDairy: true,
    dailyBudgetInr: 300,
    budgetTier: "MODERATE",
  });

  assert.ok(draft.meals.length > 0);
  assert.ok(draft.totals.calories > 0);
  assert.ok(draft.totals.dailyCostInr > 0);
});

test("Workout Generator screens out exercises conflicting with recorded knee injury", () => {
  const safe = filterExercisesSafely(
    SAMPLE_EXERCISES,
    ["BARBELL", "CABLE"],
    "knee pain"
  );
  assert.ok(!safe.some((e) => e.name.includes("Squat")));

  const draft = generateWorkoutDraft({
    exercises: SAMPLE_EXERCISES,
    fitnessGoal: "MUSCLE_HYPERTROPHY",
    trainingExperience: "INTERMEDIATE",
    trainingDaysPerWeek: 4,
    sessionDurationMin: 60,
    availableEquipment: ["BARBELL", "CABLE"],
    injuriesRestrictions: "knee pain",
  });

  assert.equal(draft.requiresInjuryReview, true);
  assert.equal(draft.days.length, 7);
});

test("Medicine Tracker: Monday-to-Sunday bounds and weekly adherence calculation", () => {
  // 2026-12-16 is a Wednesday -> week is Mon 2026-12-14 to Sun 2026-12-20
  const bounds = getMondayToSundayBounds("2026-12-16");
  assert.equal(bounds.weekStartDate, "2026-12-14");
  assert.equal(bounds.weekEndDate, "2026-12-20");

  const prev = getPreviousCompletedWeekBounds("2026-12-16");
  assert.equal(prev.weekStartDate, "2026-12-07");
  assert.equal(prev.weekEndDate, "2026-12-13");

  const report = computeWeeklyMedicineReport("2026-12-16", [
    {
      id: "m1",
      athlete_id: "a1",
      intake_date: "2026-12-14",
      intake_time: "09:00",
      status: "TAKEN",
      notes: "",
      admin_id: "u1",
    },
    {
      id: "m2",
      athlete_id: "a1",
      intake_date: "2026-12-15",
      intake_time: "09:00",
      status: "TAKEN",
      notes: "",
      admin_id: "u1",
    },
    {
      id: "m3",
      athlete_id: "a1",
      intake_date: "2026-12-16",
      intake_time: "09:00",
      status: "MISSED",
      notes: "",
      admin_id: "u1",
    },
    {
      id: "m4",
      athlete_id: "a1",
      intake_date: "2026-12-17",
      intake_time: "09:00",
      status: "PENDING",
      notes: "",
      admin_id: "u1",
    },
  ]);

  assert.equal(report.totalIntakeDays, 4);
  assert.equal(report.takenCount, 2);
  assert.equal(report.missedCount, 1);
  assert.equal(report.pendingCount, 1);
  assert.equal(report.adherencePct, 50);
  assert.equal(report.dailyHistory.length, 7);
});

test("Client Onboarding: Programme-specific missing field detection & BMI/Assessment", () => {
  const incompleteAthlete = {
    id: "a1",
    full_name: "Arjun",
    date_of_birth: null,
    sex: "MALE" as const,
    height_cm: null,
    current_weight_kg: 72,
    fitness_experience: "BEGINNER" as const,
    activity_level: "MODERATE" as const,
    fitness_goal: "FAT_LOSS" as const,
    food_preference: "NON_VEGETARIAN",
    daily_food_budget_inr: 250,
    workout_location: "GYM",
    training_days_per_week: 5,
  };

  const progressMissing = getMissingFieldsForProgramme(
    incompleteAthlete,
    "PROGRESS"
  );
  assert.deepEqual(progressMissing, ["height_cm"]);

  const dietMissing = getMissingFieldsForProgramme(incompleteAthlete, "DIET");
  assert.ok(dietMissing.includes("date_of_birth"));
  assert.ok(dietMissing.includes("height_cm"));

  const completeAthlete = {
    ...incompleteAthlete,
    date_of_birth: "2000-01-15",
    height_cm: 175,
  };
  assert.equal(
    getMissingFieldsForProgramme(completeAthlete, "DIET").length,
    0
  );
  assert.equal(computeOnboardingCompletionPct(completeAthlete), 100);

  const assessment = computeFitnessAssessment(completeAthlete);
  assert.equal(assessment.bmi, 23.5);
  assert.ok(assessment.targets && assessment.targets.targetCalories > 0);
});
