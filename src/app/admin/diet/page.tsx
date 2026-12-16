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
  scaleFoodNutrition,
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
import { calculateAge, formatCurrencyINR } from "@/lib/utils";

const MEAL_CATEGORIES: { key: MealCategory; label: string; defaultTime: string }[] = [
  { key: "EARLY_MORNING", label: "1. Early Morning", defaultTime: "06:30" },
  { key: "BREAKFAST", label: "2. Breakfast", defaultTime: "08:00" },
  { key: "MID_MORNING", label: "3. Mid-Morning", defaultTime: "11:00" },
  { key: "LUNCH", label: "4. Lunch", defaultTime: "13:15" },
  { key: "EVENING_SNACK", label: "5. Evening Snack", defaultTime: "16:30" },
  { key: "PRE_WORKOUT", label: "6. Pre-Workout", defaultTime: "17:30" },
  { key: "POST_WORKOUT", label: "7. Post-Workout", defaultTime: "18:45" },
  { key: "DINNER", label: "8. Dinner", defaultTime: "20:30" },
  { key: "BEFORE_BED", label: "9. Before Bed", defaultTime: "22:00" },
];

export default function AdminDietPage() {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [plans, setPlans] = useState<{ id: string; title: string; status: string; athlete_id: string; daily_budget_inr: number }[]>([]);
  const [selectedAthleteId, setSelectedAthleteId] = useState("");
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoal>("MUSCLE_HYPERTROPHY");
  const [foodPreference, setFoodPreference] = useState<FoodPreference>("NON_VEGETARIAN");
  const [allowEggs, setAllowEggs] = useState(true);
  const [allowDairy, setAllowDairy] = useState(true);
  const [budgetTier, setBudgetTier] = useState<BudgetTier>("MODERATE");
  const [dailyBudgetInr, setDailyBudgetInr] = useState(250);
  const [planTitle, setPlanTitle] = useState("Personalized Tamil Nadu Diet Plan");
  const [meals, setMeals] = useState<DietMealDraft[]>([]);
  const [foodSearch, setFoodSearch] = useState("");
  const [activeMealSlot, setActiveMealSlot] = useState<MealCategory>("BREAKFAST");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [customFoodModal, setCustomFoodModal] = useState(false);
  const [customFood, setCustomFood] = useState({
    name: "",
    local_name_tamil: "",
    category: "SNACK",
    food_type: "VEG",
    serving_size: "1 serving",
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
    setPlanTitle(`${a.full_name} — Tamil Nadu Diet Plan`);
  }

  const selectedAthlete = athletes.find((a) => a.id === selectedAthleteId);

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
      hasMedicalCondition: Boolean(selectedAthlete.injuries_restrictions?.toLowerCase().includes("diabetes") || selectedAthlete.injuries_restrictions?.toLowerCase().includes("renal")),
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
    setMeals(draft.meals);
    setStatusMsg("Generated editable Tamil Nadu diet draft. Review & adjust before publishing.");
  }

  function addFoodToMeal(food: FoodItem) {
    const scaled = scaleFoodNutrition(food, food.default_quantity);
    setMeals((prev) => {
      const existingIdx = prev.findIndex((m) => m.mealCategory === activeMealSlot);
      const newItem = {
        foodId: food.id,
        foodName: food.name,
        localNameTamil: food.local_name_tamil,
        quantity: food.default_quantity,
        unit: food.default_unit,
        calories: scaled.calories,
        protein: scaled.protein,
        carbs: scaled.carbs,
        fat: scaled.fat,
        costInr: scaled.costInr,
        preparationNotes: food.cooking_method,
      };
      if (existingIdx >= 0) {
        const copy = [...prev];
        copy[existingIdx] = {
          ...copy[existingIdx],
          items: [...copy[existingIdx].items, newItem],
        };
        return copy;
      }
      const meta = MEAL_CATEGORIES.find((c) => c.key === activeMealSlot)!;
      return [
        ...prev,
        {
          mealCategory: activeMealSlot,
          mealTime: meta.defaultTime,
          sortOrder: MEAL_CATEGORIES.findIndex((c) => c.key === activeMealSlot) + 1,
          instructions: "",
          items: [newItem],
        },
      ];
    });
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
          ? "Diet plan approved & published to athlete portal!"
          : "Diet plan saved as DRAFT."
      );
      await loadAll();
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateCustomFood(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/diet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CREATE_FOOD", ...customFood }),
    });
    if (res.ok) {
      setCustomFoodModal(false);
      await loadAll();
    }
  }

  const filteredFoods = foods.filter((f) => {
    if (foodPreference === "VEGETARIAN" && (f.food_type === "NON_VEG" || (f.food_type === "EGG" && !allowEggs))) {
      return false;
    }
    if (foodPreference === "EGGETARIAN" && f.food_type === "NON_VEG") {
      return false;
    }
    if (!allowDairy && f.contains_dairy) return false;
    const q = foodSearch.toLowerCase();
    return (
      f.name.toLowerCase().includes(q) ||
      f.local_name_tamil.toLowerCase().includes(q) ||
      f.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Personalized Tamil Nadu Diet Engine
          </h1>
          <p className="text-sm text-[#90949E]">
            Individualized nutrition targets, affordable Tamil Nadu foods, and
            INR budget planning.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setCustomFoodModal(true)}>
            <Plus className="w-4 h-4" />
            Custom Food
          </Button>
          <Button onClick={handleGenerateDraft} disabled={!selectedAthlete}>
            <Sparkles className="w-4 h-4" />
            Generate TN Diet Draft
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
              setDailyBudgetInr(tier === "ECONOMICAL" ? 150 : tier === "MODERATE" ? 250 : 400);
            }}
          >
            <option value="ECONOMICAL">Economical (₹150/day)</option>
            <option value="MODERATE">Moderate (₹250/day)</option>
            <option value="FLEXIBLE">Flexible (₹400+/day)</option>
          </Select>

          <Input
            label="Custom Daily Budget (₹)"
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
              Allow Dairy (Milk/Curd)
            </label>
          </div>
        </div>
      </Card>

      {/* Calculated Nutrition Targets + Live Totals */}
      {targets && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">
                Estimated Nutrition Targets (Mifflin-St Jeor)
              </h3>
              <Badge variant={targets.requiresClinicalReview ? "danger" : "warning"}>
                {targets.requiresClinicalReview ? "Clinical Review Required" : "Estimated Draft"}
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
                Selected Meal Totals &amp; Cost Breakdown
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
                <p className="text-[11px] text-[#90949E]">P / C / F</p>
                <p className="text-sm font-bold">
                  {totals.protein} / {totals.carbs} / {totals.fat}g
                </p>
              </div>
              <div className="rounded-xl bg-[#191C22] p-2.5">
                <p className="text-[11px] text-[#90949E]">Weekly Cost</p>
                <p className="text-sm font-bold">
                  {formatCurrencyINR(totals.budget.weekly)}
                </p>
              </div>
              <div className="rounded-xl bg-[#191C22] p-2.5">
                <p className="text-[11px] text-[#90949E]">Monthly Cost</p>
                <p className="text-sm font-bold">
                  {formatCurrencyINR(totals.budget.monthly)}
                </p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Interactive Meal Builder + Tamil Nadu Food Database */}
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
                  disabled={meals.length === 0}
                  onClick={() => savePlan(false)}
                >
                  Save Draft
                </Button>
                <Button
                  loading={saving}
                  disabled={meals.length === 0}
                  onClick={() => savePlan(true)}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Approve &amp; Publish
                </Button>
              </div>
            </div>

            {meals.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#272B32] p-8 text-center text-sm text-[#90949E]">
                Click <span className="text-[#C6FF45]">Generate TN Diet Draft</span> or pick a meal slot and add foods from the Tamil Nadu database on the right.
              </div>
            ) : (
              <div className="space-y-3">
                {meals.map((meal) => (
                  <div
                    key={meal.mealCategory}
                    className={`rounded-xl border p-4 transition-colors ${
                      activeMealSlot === meal.mealCategory
                        ? "border-[#C6FF45]/50 bg-[#191C22]"
                        : "border-[#272B32] bg-[#191C22]/50"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <button
                        type="button"
                        onClick={() => setActiveMealSlot(meal.mealCategory)}
                        className="text-sm font-semibold text-white hover:text-[#C6FF45] cursor-pointer"
                      >
                        {meal.mealCategory.replace(/_/g, " ")} &bull;{" "}
                        <span className="text-xs text-[#90949E]">
                          {meal.mealTime}
                        </span>
                      </button>
                      <Badge>
                        {formatCurrencyINR(
                          meal.items.reduce((s, i) => s + i.costInr, 0)
                        )}
                      </Badge>
                    </div>

                    {meal.items.length === 0 ? (
                      <p className="text-xs text-[#90949E]">
                        No items yet. Select foods from the database.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {meal.items.map((item, idx) => (
                          <div
                            key={`${item.foodId}-${idx}`}
                            className="flex items-center justify-between rounded-lg bg-[#121419] px-3 py-2 text-xs"
                          >
                            <div>
                              <span className="font-medium text-white">
                                {item.foodName}
                              </span>{" "}
                              {item.localNameTamil && (
                                <span className="text-[#90949E]">
                                  ({item.localNameTamil})
                                </span>
                              )}
                              <p className="text-[#90949E]">
                                {item.quantity} {item.unit} &bull; {item.calories} kcal &bull; P:{item.protein}g C:{item.carbs}g F:{item.fat}g
                              </p>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="text-[#C6FF45] font-medium">
                                {formatCurrencyINR(item.costInr)}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  removeItemFromMeal(meal.mealCategory, idx)
                                }
                                className="text-[#90949E] hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Existing Plans History */}
          <Card>
            <h3 className="text-sm font-semibold mb-3">
              Versioned Diet Plans ({plans.filter((p) => p.athlete_id === selectedAthleteId).length})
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
                    <Badge variant={p.status === "APPROVED" ? "lime" : "default"}>
                      {p.status}
                    </Badge>
                  </div>
                ))}
            </div>
          </Card>
        </div>

        {/* Searchable Tamil Nadu Food Database */}
        <div className="lg:col-span-5">
          <Card className="sticky top-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Utensils className="w-4 h-4 text-[#C6FF45]" />
                Tamil Nadu Food Database
              </h3>
              <Select
                value={activeMealSlot}
                onChange={(e) =>
                  setActiveMealSlot(e.target.value as MealCategory)
                }
                className="py-1.5 text-xs"
              >
                {MEAL_CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    Add to: {c.label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="relative mb-3">
              <Search className="w-4 h-4 text-[#90949E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={foodSearch}
                onChange={(e) => setFoodSearch(e.target.value)}
                placeholder="Search Idli, Dosa, Ragi, Sundal, Egg, Chicken..."
                className="w-full rounded-xl border border-[#272B32] bg-[#191C22] pl-9 pr-3 py-2 text-xs text-white placeholder:text-[#5E636E] focus:border-[#C6FF45] focus:outline-none"
              />
            </div>

            <div className="max-h-[540px] overflow-y-auto space-y-2 pr-1">
              {filteredFoods.map((food) => (
                <div
                  key={food.id}
                  className="flex items-center justify-between rounded-xl border border-[#272B32] bg-[#191C22] p-3 hover:border-[#3A404A]"
                >
                  <div className="min-w-0 pr-2">
                    <p className="text-xs font-semibold text-white truncate">
                      {food.name}{" "}
                      {food.local_name_tamil && (
                        <span className="text-[#90949E] font-normal">
                          ({food.local_name_tamil})
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-[#90949E] mt-0.5">
                      {food.serving_size} &bull; {food.food_nutrition?.calories_kcal ?? 0} kcal &bull; P:{food.food_nutrition?.protein_g ?? 0}g
                    </p>
                    <div className="flex items-center gap-1.5 mt-1">
                      <Badge className="text-[10px] py-0">
                        {food.food_type}
                      </Badge>
                      <span className="text-[11px] text-[#C6FF45] font-medium">
                        {formatCurrencyINR(food.approx_cost_inr)}
                      </span>
                      {food.is_estimate && (
                        <span className="text-[10px] text-amber-400">Est.</span>
                      )}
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
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Custom Food Modal */}
      <Modal
        open={customFoodModal}
        onClose={() => setCustomFoodModal(false)}
        title="Add Custom Local Food"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateCustomFood} className="space-y-3">
          <Input
            label="Food Name *"
            required
            value={customFood.name}
            onChange={(e) => setCustomFood({ ...customFood, name: e.target.value })}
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
              label="Category"
              value={customFood.category}
              onChange={(e) =>
                setCustomFood({ ...customFood, category: e.target.value })
              }
            >
              <option value="BREAKFAST">Breakfast</option>
              <option value="LUNCH">Lunch</option>
              <option value="DINNER">Dinner</option>
              <option value="SNACK">Snack</option>
              <option value="PROTEIN">Protein</option>
            </Select>
            <Select
              label="Type"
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
              label="Serving Size"
              value={customFood.serving_size}
              onChange={(e) =>
                setCustomFood({ ...customFood, serving_size: e.target.value })
              }
            />
            <Input
              label="Cost (INR)"
              type="number"
              value={customFood.approx_cost_inr}
              onChange={(e) =>
                setCustomFood({ ...customFood, approx_cost_inr: e.target.value })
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
    </div>
  );
}
