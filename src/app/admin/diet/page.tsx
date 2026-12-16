"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Utensils,
  Sparkles,
  Plus,
  Trash2,
  CheckCircle2,
  Search,
  AlertTriangle,
  IndianRupee,
  Edit3,
} from "lucide-react";
import type {
  Athlete,
  BudgetTier,
  FitnessGoal,
  FoodItem,
  FoodPreference,
  MealCategory,
} from "@/types/database";
import {
  calculateBudgetSummary,
  calculateNutritionTargets,
  scaleFoodByGrams,
} from "@/lib/calculations/nutrition";
import {
  generateTamilNaduDietDraft,
  type DietMealDraft,
} from "@/lib/calculations/tamil-nadu-diet-generator";
import {
  Card,
  Button,
  Input,
  Select,
  Badge,
  Modal,
} from "@/components/shared/ui";
import { AdminAiSettingsPanel } from "@/components/diet/AdminAiSettingsPanel";
import { calculateAge, formatCurrencyINR } from "@/lib/utils";

const SIX_MEAL_CATEGORIES: {
  key: MealCategory;
  label: string;
  defaultTime: string;
}[] = [
  { key: "BREAKFAST", label: "1. Breakfast", defaultTime: "08:00" },
  { key: "MID_MORNING", label: "2. Mid-Morning Meal", defaultTime: "11:00" },
  { key: "LUNCH", label: "3. Lunch", defaultTime: "13:15" },
  { key: "EVENING_SNACK", label: "4. Evening Snacks", defaultTime: "16:30" },
  { key: "PRE_WORKOUT", label: "5. Pre-Workout Meal", defaultTime: "17:30" },
  { key: "DINNER", label: "6. Dinner", defaultTime: "20:30" },
];

function createEmptySixMeals(): DietMealDraft[] {
  return SIX_MEAL_CATEGORIES.map((c, idx) => ({
    mealCategory: c.key,
    mealTime: c.defaultTime,
    sortOrder: idx + 1,
    instructions: "",
    items: [],
  }));
}

interface SavedDietPlan {
  id: string;
  title: string;
  status: string;
  athlete_id: string;
  daily_budget_inr: number;
  diet_plan_versions?: {
    id: string;
    meals: {
      id: string;
      meal_category: MealCategory;
      meal_time: string;
      sort_order: number;
      instructions: string;
      meal_food_items: {
        id: string;
        food_id: string | null;
        custom_food_name: string | null;
        quantity: number;
        quantity_grams: number | null;
        unit: string;
        calories_kcal: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
        estimated_cost_inr: number;
        preparation_notes: string;
      }[];
    }[];
  }[];
}

export default function AdminDietPage() {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [plans, setPlans] = useState<SavedDietPlan[]>([]);
  const [selectedAthleteId, setSelectedAthleteId] = useState("");
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoal>("MUSCLE_HYPERTROPHY");
  const [foodPreference, setFoodPreference] = useState<FoodPreference>("NON_VEGETARIAN");
  const [allowEggs, setAllowEggs] = useState(true);
  const [allowDairy, setAllowDairy] = useState(true);
  const [budgetTier, setBudgetTier] = useState<BudgetTier>("MODERATE");
  const [dailyBudgetInr, setDailyBudgetInr] = useState(250);
  const [planTitle, setPlanTitle] = useState("Personalized South Indian Diet Plan");
  const [meals, setMeals] = useState<DietMealDraft[]>(createEmptySixMeals());
  const [foodSearch, setFoodSearch] = useState("");
  const [filterByActiveMeal, setFilterByActiveMeal] = useState(true);
  const [activeMealSlot, setActiveMealSlot] = useState<MealCategory>("BREAKFAST");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [customFoodModal, setCustomFoodModal] = useState(false);
  const [customFood, setCustomFood] = useState({
    name: "",
    local_name_tamil: "",
    category: "BREAKFAST",
    food_type: "VEG",
    serving_size: "100g",
    serving_weight_g: "100",
    piece_weight_g: "",
    approx_cost_inr: "20",
    calories_kcal: "150",
    protein_g: "6",
    carbs_g: "20",
    fat_g: "4",
  });

  async function loadAll() {
    const [athRes, dietRes] = await Promise.all([
      fetch("/api/athletes"),
      fetch("/api/diet"),
    ]);
    const athData = await athRes.json();
    const dietData = await dietRes.json();
    const list = (athData.athletes ?? []).filter((a: Athlete) => !a.is_archived);
    setAthletes(list);
    setFoods(dietData.foods ?? []);
    setPlans(dietData.plans ?? []);
    if (list.length > 0 && !selectedAthleteId) {
      selectAthlete(list[0]);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function selectAthlete(a: Athlete) {
    setSelectedAthleteId(a.id);
    setFitnessGoal(a.fitness_goal);
    setFoodPreference(a.food_preference);
    setAllowEggs(a.allow_eggs);
    setAllowDairy(a.allow_dairy);
    setBudgetTier(a.budget_tier);
    setDailyBudgetInr(Number(a.daily_food_budget_inr || 250));
    setPlanTitle(`${a.full_name} — South Indian Diet Plan`);
  }

  const selectedAthlete = athletes.find((a) => a.id === selectedAthleteId);
  const foodsById = useMemo(() => new Map(foods.map((f) => [f.id, f])), [foods]);

  const targets = useMemo(() => {
    if (!selectedAthlete) return null;
    const age = calculateAge(selectedAthlete.date_of_birth) ?? 25;
    return calculateNutritionTargets({
      weightKg: Number(selectedAthlete.current_weight_kg ?? 70),
      heightCm: Number(selectedAthlete.height_cm ?? 172),
      ageYears: age,
      sex: selectedAthlete.sex,
      activityLevel: selectedAthlete.activity_level,
      fitnessGoal,
      hasMedicalCondition: Boolean(
        selectedAthlete.injuries_restrictions?.toLowerCase().includes("diabetes") ||
          selectedAthlete.injuries_restrictions?.toLowerCase().includes("renal")
      ),
    });
  }, [selectedAthlete, fitnessGoal]);

  const totals = useMemo(() => {
    const t = meals.reduce(
      (acc, m) => {
        for (const it of m.items) {
          acc.calories += it.calories;
          acc.protein += it.protein;
          acc.carbs += it.carbs;
          acc.fat += it.fat;
          acc.cost += it.costInr;
        }
        return acc;
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0, cost: 0 }
    );
    return {
      calories: Math.round(t.calories),
      protein: Number(t.protein.toFixed(1)),
      carbs: Number(t.carbs.toFixed(1)),
      fat: Number(t.fat.toFixed(1)),
      budget: calculateBudgetSummary(t.cost),
    };
  }, [meals]);

  const remainingCalories = targets
    ? targets.targetCalories - totals.calories
    : 0;

  function handleGenerateDraft() {
    if (!selectedAthlete || !targets) return;
    const draft = generateTamilNaduDietDraft({
      allFoods: foods,
      targets,
      foodPreference,
      allowEggs,
      allowDairy,
      allergies: selectedAthlete.food_allergies,
      restrictions: selectedAthlete.food_restrictions,
      dailyBudgetInr,
      budgetTier,
    });
    // Ensure all 6 meal slots are present
    const byCat = new Map(draft.meals.map((m) => [m.mealCategory, m]));
    setMeals(
      SIX_MEAL_CATEGORIES.map((c, idx) => {
        const found = byCat.get(c.key);
        return (
          found ?? {
            mealCategory: c.key,
            mealTime: c.defaultTime,
            sortOrder: idx + 1,
            instructions: "",
            items: [],
          }
        );
      })
    );
    setStatusMsg(
      "Generated editable 6-meal South Indian diet draft. Adjust gram quantities or foods before publishing."
    );
  }

  function addFoodToMeal(food: FoodItem) {
    const defaultGrams =
      food.serving_weight_g && food.serving_weight_g > 0
        ? food.serving_weight_g
        : 100;
    const scaled = scaleFoodByGrams(food, defaultGrams);

    setMeals((prev) =>
      prev.map((m) => {
        if (m.mealCategory !== activeMealSlot) return m;
        return {
          ...m,
          items: [
            ...m.items,
            {
              foodId: food.id,
              foodName: food.name,
              localNameTamil: food.local_name_tamil,
              quantity: scaled.grams,
              quantityGrams: scaled.grams,
              unit: "g",
              pieceWeightG: food.piece_weight_g ?? null,
              calories: scaled.calories,
              protein: scaled.protein,
              carbs: scaled.carbs,
              fat: scaled.fat,
              costInr: scaled.costInr,
              preparationNotes: food.cooking_method,
            },
          ],
        };
      })
    );
  }

  function updateItemGrams(
    mealCategory: MealCategory,
    itemIdx: number,
    newGrams: number
  ) {
    const safeGrams = Math.max(0, newGrams);
    setMeals((prev) =>
      prev.map((m) => {
        if (m.mealCategory !== mealCategory) return m;
        return {
          ...m,
          items: m.items.map((item, idx) => {
            if (idx !== itemIdx) return item;
            const food = foodsById.get(item.foodId);
            if (food) {
              const scaled = scaleFoodByGrams(food, safeGrams);
              return {
                ...item,
                quantity: scaled.grams,
                quantityGrams: scaled.grams,
                unit: "g",
                calories: scaled.calories,
                protein: scaled.protein,
                carbs: scaled.carbs,
                fat: scaled.fat,
                costInr: scaled.costInr,
              };
            }
            const factor =
              item.quantityGrams > 0 ? safeGrams / item.quantityGrams : 1;
            return {
              ...item,
              quantity: safeGrams,
              quantityGrams: safeGrams,
              calories: Math.round(item.calories * factor),
              protein: Number((item.protein * factor).toFixed(1)),
              carbs: Number((item.carbs * factor).toFixed(1)),
              fat: Number((item.fat * factor).toFixed(1)),
              costInr: Number((item.costInr * factor).toFixed(2)),
            };
          }),
        };
      })
    );
  }

  function removeItemFromMeal(mealCategory: MealCategory, idx: number) {
    setMeals((prev) =>
      prev.map((m) =>
        m.mealCategory === mealCategory
          ? { ...m, items: m.items.filter((_, i) => i !== idx) }
          : m
      )
    );
  }

  function loadSavedPlanIntoBuilder(plan: SavedDietPlan) {
    setPlanTitle(`${plan.title} (Edited)`);
    const version = plan.diet_plan_versions?.[0];
    if (!version) return;
    const byCat = new Map(version.meals.map((m) => [m.meal_category, m]));
    setMeals(
      SIX_MEAL_CATEGORIES.map((c, idx) => {
        const m = byCat.get(c.key);
        return {
          mealCategory: c.key,
          mealTime: m?.meal_time ?? c.defaultTime,
          sortOrder: idx + 1,
          instructions: m?.instructions ?? "",
          items: (m?.meal_food_items ?? []).map((it) => {
            const grams = Number(it.quantity_grams ?? it.quantity ?? 100);
            return {
              foodId: it.food_id ?? "",
              foodName: it.custom_food_name ?? "Food Item",
              localNameTamil: "",
              quantity: grams,
              quantityGrams: grams,
              unit: "g",
              calories: Number(it.calories_kcal),
              protein: Number(it.protein_g),
              carbs: Number(it.carbs_g),
              fat: Number(it.fat_g),
              costInr: Number(it.estimated_cost_inr),
              preparationNotes: it.preparation_notes ?? "",
            };
          }),
        };
      })
    );
    setStatusMsg(`Loaded "${plan.title}" into builder for editing.`);
  }

  async function savePlan(publishImmediately: boolean) {
    if (!selectedAthlete || !targets) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/diet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          athleteId: selectedAthlete.id,
          title: planTitle,
          fitnessGoal,
          foodPreference,
          dailyBudgetInr,
          budgetTier,
          targets,
          meals,
          publishImmediately,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(`Error: ${data.error}`);
        return;
      }
      setStatusMsg(
        publishImmediately
          ? "Diet plan approved & published to athlete dashboard!"
          : "Diet plan saved as DRAFT."
      );
      await loadAll();
    } finally {
      setSaving(false);
    }
  }

  async function approveExistingPlan(dietPlanId: string) {
    const res = await fetch("/api/diet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "APPROVE_PLAN", dietPlanId }),
    });
    if (res.ok) {
      setStatusMsg("Plan approved & assigned to athlete!");
      await loadAll();
    }
  }

  async function handleCreateCustomFood(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/diet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CREATE_FOOD",
        ...customFood,
        meal_categories: [customFood.category],
      }),
    });
    if (res.ok) {
      setCustomFoodModal(false);
      await loadAll();
    }
  }

  const filteredFoods = foods.filter((f) => {
    if (
      foodPreference === "VEGETARIAN" &&
      (f.food_type === "NON_VEG" || (f.food_type === "EGG" && !allowEggs))
    ) {
      return false;
    }
    if (foodPreference === "EGGETARIAN" && f.food_type === "NON_VEG") {
      return false;
    }
    if (!allowDairy && f.contains_dairy) return false;

    if (
      filterByActiveMeal &&
      Array.isArray(f.meal_categories) &&
      f.meal_categories.length > 0 &&
      !f.meal_categories.includes(activeMealSlot)
    ) {
      return false;
    }

    const q = foodSearch.toLowerCase();
    return (
      f.name.toLowerCase().includes(q) ||
      f.local_name_tamil.toLowerCase().includes(q) ||
      f.category.toLowerCase().includes(q)
    );
  });

  const athleteAge = selectedAthlete
    ? calculateAge(selectedAthlete.date_of_birth)
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            South Indian Diet Management
          </h1>
          <p className="text-sm text-[#90949E]">
            6-meal Tamil Nadu diet builder, gram-based calorie calculator, and
            INR budget planning.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setCustomFoodModal(true)}>
            <Plus className="w-4 h-4" />
            Add Regional Food
          </Button>
          <Button onClick={handleGenerateDraft} disabled={!selectedAthlete}>
            <Sparkles className="w-4 h-4" />
            Generate 6-Meal Draft
          </Button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-[#C6FF45]/40 bg-[#C6FF45]/10 px-4 py-3 text-sm text-[#C6FF45]">
          {statusMsg}
        </div>
      )}

      {/* Athlete & Preferences Config */}
      <Card>
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <Select
            label="Select Athlete"
            value={selectedAthleteId}
            onChange={(e) => {
              const found = athletes.find((a) => a.id === e.target.value);
              if (found) selectAthlete(found);
            }}
          >
            {athletes.map((a) => (
              <option key={a.id} value={a.id}>
                {a.full_name} ({a.current_weight_kg ?? "?"} kg)
              </option>
            ))}
          </Select>

          <Select
            label="Fitness Goal"
            value={fitnessGoal}
            onChange={(e) => setFitnessGoal(e.target.value as FitnessGoal)}
          >
            <option value="MUSCLE_HYPERTROPHY">Muscle Gain</option>
            <option value="FAT_LOSS">Fat Loss</option>
            <option value="LEAN_MUSCLE_DEVELOPMENT">Lean Muscle</option>
            <option value="MAINTENANCE">Weight Maintenance</option>
            <option value="GENERAL_FITNESS">General Fitness</option>
          </Select>

          <Select
            label="Food Preference"
            value={foodPreference}
            onChange={(e) => setFoodPreference(e.target.value as FoodPreference)}
          >
            <option value="NON_VEGETARIAN">Non-Vegetarian</option>
            <option value="VEGETARIAN">Vegetarian</option>
            <option value="EGGETARIAN">Eggetarian</option>
          </Select>

          <Select
            label="Budget Tier"
            value={budgetTier}
            onChange={(e) => {
              const tier = e.target.value as BudgetTier;
              setBudgetTier(tier);
              setDailyBudgetInr(
                tier === "ECONOMICAL" ? 150 : tier === "MODERATE" ? 250 : 400
              );
            }}
          >
            <option value="ECONOMICAL">Economical (₹150/day)</option>
            <option value="MODERATE">Moderate (₹250/day)</option>
            <option value="FLEXIBLE">Flexible (₹400+/day)</option>
          </Select>

          <Input
            label="Custom Budget (₹/day)"
            type="number"
            value={dailyBudgetInr}
            onChange={(e) => setDailyBudgetInr(Number(e.target.value))}
          />

          <div className="flex flex-col justify-end gap-2 pb-1">
            <label className="flex items-center gap-2 text-xs text-[#90949E] cursor-pointer">
              <input
                type="checkbox"
                checked={allowEggs}
                onChange={(e) => setAllowEggs(e.target.checked)}
                className="accent-[#C6FF45]"
              />
              Allow Eggs
            </label>
            <label className="flex items-center gap-2 text-xs text-[#90949E] cursor-pointer">
              <input
                type="checkbox"
                checked={allowDairy}
                onChange={(e) => setAllowDairy(e.target.checked)}
                className="accent-[#C6FF45]"
              />
              Allow Dairy
            </label>
          </div>
        </div>

        {selectedAthlete && (
          <div className="mt-4 pt-3 border-t border-[#272B32] flex flex-wrap gap-4 text-xs text-[#90949E]">
            <span>
              Age: <strong className="text-white">{athleteAge ?? "—"} yrs</strong>
            </span>
            <span>
              Height:{" "}
              <strong className="text-white">
                {selectedAthlete.height_cm ?? "—"} cm
              </strong>
            </span>
            <span>
              Weight:{" "}
              <strong className="text-white">
                {selectedAthlete.current_weight_kg ?? "—"} kg
              </strong>
            </span>
            <span>
              Activity:{" "}
              <strong className="text-white">
                {selectedAthlete.activity_level}
              </strong>
            </span>
            <span>
              Goal:{" "}
              <strong className="text-[#C6FF45]">
                {fitnessGoal.replace(/_/g, " ")}
              </strong>
            </span>
          </div>
        )}
      </Card>

      {/* Targets + Daily Nutrition Summary */}
      {targets && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">
                Daily Nutrition Targets (Mifflin-St Jeor)
              </h3>
              <Badge
                variant={targets.requiresClinicalReview ? "danger" : "warning"}
              >
                {targets.requiresClinicalReview
                  ? "Clinical Review Required"
                  : "Estimated Target"}
              </Badge>
            </div>
            <div className="grid grid-cols-5 gap-2 text-center">
              <div className="rounded-xl bg-[#191C22] p-2.5">
                <p className="text-[11px] text-[#90949E]">BMR</p>
                <p className="text-sm font-bold">{targets.bmrKcal}</p>
              </div>
              <div className="rounded-xl bg-[#191C22] p-2.5">
                <p className="text-[11px] text-[#90949E]">TDEE</p>
                <p className="text-sm font-bold">{targets.tdeeKcal}</p>
              </div>
              <div className="rounded-xl bg-[#191C22] p-2.5">
                <p className="text-[11px] text-[#90949E]">Target kcal</p>
                <p className="text-sm font-bold text-[#C6FF45]">
                  {targets.targetCalories}
                </p>
              </div>
              <div className="rounded-xl bg-[#191C22] p-2.5">
                <p className="text-[11px] text-[#90949E]">Protein</p>
                <p className="text-sm font-bold">{targets.proteinGrams}g</p>
              </div>
              <div className="rounded-xl bg-[#191C22] p-2.5">
                <p className="text-[11px] text-[#90949E]">Carbs / Fat</p>
                <p className="text-sm font-bold">
                  {targets.carbsGrams}g / {targets.fatGrams}g
                </p>
              </div>
            </div>
            {targets.requiresClinicalReview && (
              <p className="mt-3 flex items-center gap-2 text-xs text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {targets.disclaimer}
              </p>
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">
                Daily Nutrition Summary &amp; Remaining Allowance
              </h3>
              <Badge
                variant={
                  totals.budget.daily <= dailyBudgetInr ? "lime" : "danger"
                }
              >
                <IndianRupee className="w-3 h-3 mr-0.5" />
                {formatCurrencyINR(totals.budget.daily)} / day
              </Badge>
            </div>
            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="rounded-xl bg-[#191C22] p-2.5">
                <p className="text-[11px] text-[#90949E]">Planned kcal</p>
                <p className="text-sm font-bold text-[#C6FF45]">
                  {totals.calories}
                </p>
              </div>
              <div className="rounded-xl bg-[#191C22] p-2.5">
                <p className="text-[11px] text-[#90949E]">Remaining kcal</p>
                <p
                  className={`text-sm font-bold ${
                    remainingCalories < 0 ? "text-red-400" : "text-emerald-400"
                  }`}
                >
                  {remainingCalories}
                </p>
              </div>
              <div className="rounded-xl bg-[#191C22] p-2.5">
                <p className="text-[11px] text-[#90949E]">P / C / F</p>
                <p className="text-sm font-bold">
                  {totals.protein} / {totals.carbs} / {totals.fat}g
                </p>
              </div>
              <div className="rounded-xl bg-[#191C22] p-2.5">
                <p className="text-[11px] text-[#90949E]">Monthly Est.</p>
                <p className="text-sm font-bold">
                  {formatCurrencyINR(totals.budget.monthly)}
                </p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* 6-Meal Interactive Builder + South Indian Food Database */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <Card>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <Input
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                className="font-semibold"
              />
              <div className="flex gap-2 shrink-0">
                <Button
                  variant="secondary"
                  loading={saving}
                  onClick={() => savePlan(false)}
                >
                  Save Draft
                </Button>
                <Button loading={saving} onClick={() => savePlan(true)}>
                  <CheckCircle2 className="w-4 h-4" />
                  Approve &amp; Assign
                </Button>
              </div>
            </div>

            <div className="space-y-3">
              {meals.map((meal) => {
                const meta = SIX_MEAL_CATEGORIES.find(
                  (c) => c.key === meal.mealCategory
                );
                const mealKcal = meal.items.reduce((s, i) => s + i.calories, 0);
                const mealP = meal.items
                  .reduce((s, i) => s + i.protein, 0)
                  .toFixed(1);
                const mealC = meal.items
                  .reduce((s, i) => s + i.carbs, 0)
                  .toFixed(1);
                const mealF = meal.items
                  .reduce((s, i) => s + i.fat, 0)
                  .toFixed(1);
                const isActive = activeMealSlot === meal.mealCategory;

                return (
                  <div
                    key={meal.mealCategory}
                    onClick={() => setActiveMealSlot(meal.mealCategory)}
                    className={`rounded-xl border p-4 transition-colors cursor-pointer ${
                      isActive
                        ? "border-[#C6FF45]/60 bg-[#191C22]"
                        : "border-[#272B32] bg-[#191C22]/50"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div>
                        <span className="text-sm font-semibold text-white">
                          {meta?.label ?? meal.mealCategory}
                        </span>{" "}
                        <span className="text-xs text-[#90949E]">
                          &bull; {meal.mealTime}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <Badge variant="lime">{mealKcal} kcal</Badge>
                        <span className="text-[#90949E]">
                          P:{mealP}g C:{mealC}g F:{mealF}g
                        </span>
                      </div>
                    </div>

                    {meal.items.length === 0 ? (
                      <p className="text-xs text-[#90949E]">
                        Click here, then select foods from the South Indian
                        database on the right.
                      </p>
                    ) : (
                      <div
                        className="space-y-2 mt-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {meal.items.map((item, idx) => (
                          <div
                            key={`${item.foodId}-${idx}`}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-[#121419] px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-medium text-white">
                                {item.foodName}
                              </span>{" "}
                              {item.localNameTamil && (
                                <span className="text-[#90949E]">
                                  ({item.localNameTamil})
                                </span>
                              )}
                              <p className="text-[#90949E]">
                                {item.calories} kcal &bull; P:{item.protein}g C:
                                {item.carbs}g F:{item.fat}g &bull;{" "}
                                {formatCurrencyINR(item.costInr)}
                                {item.pieceWeightG
                                  ? ` • (1 pc ≈ ${item.pieceWeightG}g)`
                                  : ""}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <input
                                type="number"
                                min={0}
                                step={5}
                                value={item.quantityGrams}
                                onChange={(e) =>
                                  updateItemGrams(
                                    meal.mealCategory,
                                    idx,
                                    Number(e.target.value)
                                  )
                                }
                                className="w-20 rounded-lg border border-[#272B32] bg-[#191C22] px-2 py-1 text-xs text-white text-right"
                              />
                              <span className="text-[#90949E]">g</span>
                              <button
                                type="button"
                                onClick={() =>
                                  removeItemFromMeal(meal.mealCategory, idx)
                                }
                                className="p-1 text-[#90949E] hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Saved Diet Plans History + Edit */}
          <Card>
            <h3 className="text-sm font-semibold mb-3">
              Saved &amp; Assigned Diet Plans (
              {plans.filter((p) => p.athlete_id === selectedAthleteId).length})
            </h3>
            <div className="space-y-2">
              {plans
                .filter((p) => p.athlete_id === selectedAthleteId)
                .map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl bg-[#191C22] px-4 py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-medium">{p.title}</p>
                      <p className="text-xs text-[#90949E]">
                        Budget: {formatCurrencyINR(p.daily_budget_inr)}/day
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        className="py-1 px-2.5 text-xs"
                        onClick={() => loadSavedPlanIntoBuilder(p)}
                      >
                        <Edit3 className="w-3 h-3" />
                        Edit
                      </Button>
                      {p.status !== "APPROVED" && (
                        <Button
                          className="py-1 px-2.5 text-xs"
                          onClick={() => approveExistingPlan(p.id)}
                        >
                          Approve
                        </Button>
                      )}
                      <Badge variant={p.status === "APPROVED" ? "lime" : "default"}>
                        {p.status}
                      </Badge>
                    </div>
                  </div>
                ))}
            </div>
          </Card>
        </div>

        {/* Searchable South Indian Food Database */}
        <div className="lg:col-span-5">
          <Card className="sticky top-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Utensils className="w-4 h-4 text-[#C6FF45]" />
                South Indian Food DB ({filteredFoods.length})
              </h3>
              <Select
                value={activeMealSlot}
                onChange={(e) =>
                  setActiveMealSlot(e.target.value as MealCategory)
                }
                className="py-1.5 text-xs"
              >
                {SIX_MEAL_CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="relative mb-2">
              <Search className="w-4 h-4 text-[#90949E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={foodSearch}
                onChange={(e) => setFoodSearch(e.target.value)}
                placeholder="Search Idli, Dosa, Pongal, Rice, Biryani, Corn..."
                className="w-full rounded-xl border border-[#272B32] bg-[#191C22] pl-9 pr-3 py-2 text-xs text-white placeholder:text-[#5E636E] focus:border-[#C6FF45] focus:outline-none"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#90949E] mb-3 cursor-pointer">
              <input
                type="checkbox"
                checked={filterByActiveMeal}
                onChange={(e) => setFilterByActiveMeal(e.target.checked)}
                className="accent-[#C6FF45]"
              />
              Filter foods for{" "}
              {SIX_MEAL_CATEGORIES.find((c) => c.key === activeMealSlot)?.label}
            </label>

            <div className="max-h-[560px] overflow-y-auto space-y-2 pr-1">
              {filteredFoods.map((food) => {
                const weightG = food.serving_weight_g || 100;
                return (
                  <div
                    key={food.id}
                    className="flex items-center justify-between rounded-xl border border-[#272B32] bg-[#191C22] p-3 hover:border-[#3A404A]"
                  >
                    <div className="flex items-center gap-3 min-w-0 pr-2">
                      <div className="w-9 h-9 rounded-lg bg-[#121419] border border-[#272B32] flex items-center justify-center shrink-0 text-[10px] font-bold text-[#C6FF45]">
                        {food.food_type === "NON_VEG"
                          ? "NV"
                          : food.food_type === "EGG"
                            ? "EGG"
                            : "VEG"}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          {food.name}{" "}
                          {food.local_name_tamil && (
                            <span className="text-[#90949E] font-normal">
                              ({food.local_name_tamil})
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-[#90949E] mt-0.5">
                          {weightG}g
                          {food.piece_weight_g
                            ? ` (${food.piece_weight_g}g/pc)`
                            : ""}{" "}
                          &bull; {food.food_nutrition?.calories_kcal ?? 0} kcal
                          &bull; P:{food.food_nutrition?.protein_g ?? 0}g C:
                          {food.food_nutrition?.carbs_g ?? 0}g F:
                          {food.food_nutrition?.fat_g ?? 0}g
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => addFoodToMeal(food)}
                      className="px-2.5 py-1.5 text-xs shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>

      {/* Custom Regional Food Modal */}
      <Modal
        open={customFoodModal}
        onClose={() => setCustomFoodModal(false)}
        title="Add Regional South Indian Food"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateCustomFood} className="space-y-3">
          <Input
            label="Food Name *"
            required
            value={customFood.name}
            onChange={(e) =>
              setCustomFood({ ...customFood, name: e.target.value })
            }
          />
          <Input
            label="Tamil Name (Optional)"
            value={customFood.local_name_tamil}
            onChange={(e) =>
              setCustomFood({ ...customFood, local_name_tamil: e.target.value })
            }
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Meal Category"
              value={customFood.category}
              onChange={(e) =>
                setCustomFood({ ...customFood, category: e.target.value })
              }
            >
              <option value="BREAKFAST">Breakfast</option>
              <option value="MID_MORNING">Mid-Morning</option>
              <option value="LUNCH">Lunch</option>
              <option value="EVENING_SNACK">Evening Snack</option>
              <option value="PRE_WORKOUT">Pre-Workout</option>
              <option value="DINNER">Dinner</option>
            </Select>
            <Select
              label="Food Type"
              value={customFood.food_type}
              onChange={(e) =>
                setCustomFood({ ...customFood, food_type: e.target.value })
              }
            >
              <option value="VEG">Vegetarian</option>
              <option value="EGG">Egg</option>
              <option value="NON_VEG">Non-Vegetarian</option>
            </Select>
            <Input
              label="Serving Weight (g) *"
              type="number"
              required
              value={customFood.serving_weight_g}
              onChange={(e) =>
                setCustomFood({
                  ...customFood,
                  serving_weight_g: e.target.value,
                })
              }
            />
            <Input
              label="Weight per Piece (g, optional)"
              type="number"
              value={customFood.piece_weight_g}
              onChange={(e) =>
                setCustomFood({ ...customFood, piece_weight_g: e.target.value })
              }
            />
            <Input
              label="Calories (kcal)"
              type="number"
              value={customFood.calories_kcal}
              onChange={(e) =>
                setCustomFood({ ...customFood, calories_kcal: e.target.value })
              }
            />
            <Input
              label="Protein (g)"
              type="number"
              value={customFood.protein_g}
              onChange={(e) =>
                setCustomFood({ ...customFood, protein_g: e.target.value })
              }
            />
            <Input
              label="Carbs (g)"
              type="number"
              value={customFood.carbs_g}
              onChange={(e) =>
                setCustomFood({ ...customFood, carbs_g: e.target.value })
              }
            />
            <Input
              label="Fat (g)"
              type="number"
              value={customFood.fat_g}
              onChange={(e) =>
                setCustomFood({ ...customFood, fat_g: e.target.value })
              }
            />
            <Input
              label="Cost (INR)"
              type="number"
              value={customFood.approx_cost_inr}
              onChange={(e) =>
                setCustomFood({
                  ...customFood,
                  approx_cost_inr: e.target.value,
                })
              }
            />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCustomFoodModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Add Food</Button>
          </div>
        </form>
      </Modal>

      <AdminAiSettingsPanel />
    </div>
  );
}
