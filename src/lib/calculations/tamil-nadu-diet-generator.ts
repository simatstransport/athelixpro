import type {
  BudgetTier,
  FoodItem,
  FoodPreference,
  MealCategory,
} from "../../types/database";
import { scaleFoodNutrition, type NutritionTargets } from "./nutrition";

export interface DietPlanItemDraft {
  foodId: string;
  foodName: string;
  localNameTamil: string;
  quantity: number;
  unit: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  costInr: number;
  preparationNotes: string;
}

export interface DietMealDraft {
  mealCategory: MealCategory;
  mealTime: string;
  sortOrder: number;
  instructions: string;
  items: DietPlanItemDraft[];
}

export interface GeneratedDietDraft {
  meals: DietMealDraft[];
  totals: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    dailyCostInr: number;
    weeklyCostInr: number;
    monthlyCostInr: number;
  };
  withinBudget: boolean;
}

export function filterFoodsForAthlete(
  foods: FoodItem[],
  prefs: {
    foodPreference: FoodPreference;
    allowEggs: boolean;
    allowDairy: boolean;
    allergies?: string;
    restrictions?: string;
    budgetTier?: BudgetTier;
  }
): FoodItem[] {
  const allergyTerms = `${prefs.allergies ?? ""} ${prefs.restrictions ?? ""}`
    .toLowerCase()
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return foods.filter((f) => {
    if (!f.is_active) return false;

    if (prefs.foodPreference === "VEGETARIAN") {
      if (f.food_type === "NON_VEG") return false;
      if (f.food_type === "EGG" && !prefs.allowEggs) return false;
      if (f.contains_egg && !prefs.allowEggs) return false;
    } else if (prefs.foodPreference === "EGGETARIAN") {
      if (f.food_type === "NON_VEG") return false;
    }

    if (!prefs.allowDairy && f.contains_dairy) return false;

    if (allergyTerms.length > 0) {
      const hay = `${f.name} ${f.local_name_tamil} ${f.category}`.toLowerCase();
      if (allergyTerms.some((term) => hay.includes(term))) {
        return false;
      }
    }

    return true;
  });
}

function pickBestFood(
  pool: FoodItem[],
  categories: FoodItem["category"][],
  preferHighProtein: boolean,
  maxCost: number
): FoodItem | undefined {
  const candidates = pool.filter(
    (f) => categories.includes(f.category) && f.approx_cost_inr <= maxCost
  );
  const fallback = pool.filter((f) => categories.includes(f.category));
  const list = candidates.length > 0 ? candidates : fallback;
  if (list.length === 0) return undefined;

  if (preferHighProtein) {
    return [...list].sort(
      (a, b) =>
        (b.food_nutrition?.protein_g ?? 0) / Math.max(1, b.approx_cost_inr) -
        (a.food_nutrition?.protein_g ?? 0) / Math.max(1, a.approx_cost_inr)
    )[0];
  }
  return [...list].sort((a, b) => a.approx_cost_inr - b.approx_cost_inr)[0];
}

function toDraftItem(food: FoodItem, multiplier = 1): DietPlanItemDraft {
  const qty = Number((food.default_quantity * multiplier).toFixed(1));
  const scaled = scaleFoodNutrition(food, qty);
  return {
    foodId: food.id,
    foodName: food.name,
    localNameTamil: food.local_name_tamil,
    quantity: qty,
    unit: food.default_unit,
    calories: scaled.calories,
    protein: scaled.protein,
    carbs: scaled.carbs,
    fat: scaled.fat,
    costInr: scaled.costInr,
    preparationNotes: food.cooking_method,
  };
}

export function generateTamilNaduDietDraft(params: {
  allFoods: FoodItem[];
  targets: NutritionTargets;
  foodPreference: FoodPreference;
  allowEggs: boolean;
  allowDairy: boolean;
  allergies?: string;
  restrictions?: string;
  dailyBudgetInr: number;
  budgetTier: BudgetTier;
}): GeneratedDietDraft {
  const pool = filterFoodsForAthlete(params.allFoods, {
    foodPreference: params.foodPreference,
    allowEggs: params.allowEggs,
    allowDairy: params.allowDairy,
    allergies: params.allergies,
    restrictions: params.restrictions,
    budgetTier: params.budgetTier,
  });

  const perMealCap = Math.max(25, params.dailyBudgetInr * 0.35);
  const scaleFactor =
    params.targets.targetCalories > 2400
      ? 1.25
      : params.targets.targetCalories < 1700
        ? 0.85
        : 1;

  const breakfastCarb = pickBestFood(pool, ["BREAKFAST"], false, perMealCap);
  const breakfastProtein = pickBestFood(
    pool.filter((f) => f.id !== breakfastCarb?.id),
    ["PROTEIN", "BEVERAGE"],
    true,
    perMealCap
  );

  const lunchRice = pickBestFood(
    pool.filter((f) => f.name.toLowerCase().includes("rice") || f.name.toLowerCase().includes("millet")),
    ["LUNCH", "DINNER"],
    false,
    perMealCap
  );
  const lunchSide = pickBestFood(
    pool.filter((f) => f.id !== lunchRice?.id && (f.name.toLowerCase().includes("sambar") || f.name.toLowerCase().includes("poriyal") || f.name.toLowerCase().includes("kootu"))),
    ["LUNCH"],
    false,
    perMealCap
  );
  const lunchProtein = pickBestFood(
    pool.filter((f) => f.id !== lunchRice?.id && f.id !== lunchSide?.id),
    ["PROTEIN", "LUNCH"],
    true,
    perMealCap
  );

  const snackItem = pickBestFood(pool, ["SNACK"], true, perMealCap);
  const postWorkoutProtein = pickBestFood(
    pool.filter((f) => f.id !== lunchProtein?.id),
    ["PROTEIN"],
    true,
    perMealCap
  );
  const dinnerBase = pickBestFood(
    pool.filter((f) => f.id !== lunchRice?.id),
    ["DINNER", "BREAKFAST"],
    false,
    perMealCap
  );
  const dinnerProtein = pickBestFood(
    pool.filter((f) => f.id !== dinnerBase?.id),
    ["PROTEIN", "LUNCH"],
    true,
    perMealCap
  );

  const mealSlots: DietMealDraft[] = [
    {
      mealCategory: "EARLY_MORNING",
      mealTime: "06:30",
      sortOrder: 1,
      instructions: "Warm water + pre-breakfast light fuel if training early.",
      items: snackItem && snackItem.name.toLowerCase().includes("banana") ? [toDraftItem(snackItem, 1)] : [],
    },
    {
      mealCategory: "BREAKFAST",
      mealTime: "08:00",
      sortOrder: 2,
      instructions: "Home-cooked South Indian breakfast with balanced protein.",
      items: [
        ...(breakfastCarb ? [toDraftItem(breakfastCarb, scaleFactor)] : []),
        ...(breakfastProtein ? [toDraftItem(breakfastProtein, 1)] : []),
      ],
    },
    {
      mealCategory: "MID_MORNING",
      mealTime: "11:00",
      sortOrder: 3,
      instructions: "Hydrate well; light protein/fiber snack.",
      items: snackItem ? [toDraftItem(snackItem, 1)] : [],
    },
    {
      mealCategory: "LUNCH",
      mealTime: "13:15",
      sortOrder: 4,
      instructions: "Portion-controlled rice/millet with dal/sambar and lean protein.",
      items: [
        ...(lunchRice ? [toDraftItem(lunchRice, scaleFactor)] : []),
        ...(lunchSide ? [toDraftItem(lunchSide, 1)] : []),
        ...(lunchProtein ? [toDraftItem(lunchProtein, 1)] : []),
      ],
    },
    {
      mealCategory: "EVENING_SNACK",
      mealTime: "16:30",
      sortOrder: 5,
      instructions: "Affordable Tamil Nadu pulse/nut snack for steady energy.",
      items: snackItem ? [toDraftItem(snackItem, 1)] : [],
    },
    {
      mealCategory: "POST_WORKOUT",
      mealTime: "18:45",
      sortOrder: 6,
      instructions: "Fast-digesting protein within 45 minutes post-training.",
      items: postWorkoutProtein ? [toDraftItem(postWorkoutProtein, 1)] : [],
    },
    {
      mealCategory: "DINNER",
      mealTime: "20:30",
      sortOrder: 7,
      instructions: "Light, easily digestible dinner at least 90 min before sleep.",
      items: [
        ...(dinnerBase ? [toDraftItem(dinnerBase, 1)] : []),
        ...(dinnerProtein ? [toDraftItem(dinnerProtein, 1)] : []),
      ],
    },
  ];

  const totals = mealSlots.reduce(
    (acc, meal) => {
      for (const item of meal.items) {
        acc.calories += item.calories;
        acc.protein += item.protein;
        acc.carbs += item.carbs;
        acc.fat += item.fat;
        acc.dailyCostInr += item.costInr;
      }
      return acc;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0, dailyCostInr: 0 }
  );

  return {
    meals: mealSlots,
    totals: {
      calories: Math.round(totals.calories),
      protein: Number(totals.protein.toFixed(1)),
      carbs: Number(totals.carbs.toFixed(1)),
      fat: Number(totals.fat.toFixed(1)),
      dailyCostInr: Number(totals.dailyCostInr.toFixed(2)),
      weeklyCostInr: Number((totals.dailyCostInr * 7).toFixed(2)),
      monthlyCostInr: Number((totals.dailyCostInr * 30).toFixed(2)),
    },
    withinBudget: totals.dailyCostInr <= params.dailyBudgetInr,
  };
}
