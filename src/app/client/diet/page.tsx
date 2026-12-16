"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Droplets, Utensils } from "lucide-react";
import { Card, Button, Badge, EmptyState } from "@/components/shared/ui";

interface MealFoodItem {
  id: string;
  custom_food_name: string | null;
  quantity: number;
  unit: string;
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

interface Meal {
  id: string;
  meal_category: string;
  meal_time: string;
  instructions: string;
  meal_food_items: MealFoodItem[];
}

export default function ClientDietPage() {
  const [athleteId, setAthleteId] = useState<string | null>(null);
  const [plan, setPlan] = useState<{
    id: string;
    title: string;
    diet_plan_versions?: {
      id: string;
      target_calories: number;
      target_protein_g: number;
      target_carbs_g: number;
      target_fat_g: number;
      meals: Meal[];
    }[];
  } | null>(null);
  const [completedMeals, setCompletedMeals] = useState<Record<string, boolean>>({});
  const [waterLiters, setWaterLiters] = useState(2.0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const athRes = await fetch("/api/athletes");
        const athData = await athRes.json();
        const me = athData.athletes?.[0];
        if (!me) return;
        setAthleteId(me.id);

        const dietRes = await fetch(`/api/diet?athleteId=${me.id}`);
        const dietData = await dietRes.json();
        const approved = (dietData.plans ?? []).find(
          (p: { status: string }) => p.status === "APPROVED"
        );
        setPlan(approved ?? null);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function markMealCompleted(meal: Meal, versionId: string) {
    if (!athleteId) return;
    setCompletedMeals((prev) => ({ ...prev, [meal.id]: true }));
    await fetch("/api/diet/adherence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        athleteId,
        mealId: meal.id,
        dietPlanVersionId: versionId,
        mealCategory: meal.meal_category,
        status: "COMPLETED",
        waterIntakeLiters: waterLiters,
      }),
    });
  }

  if (loading) {
    return <p className="text-sm text-[#90949E]">Loading your diet plan...</p>;
  }

  const version = plan?.diet_plan_versions?.[0];
  const meals = version?.meals ?? [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">My Daily Diet</h1>
          <p className="text-xs text-[#90949E]">
            {plan ? plan.title : "Assigned nutrition schedule"}
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-[#272B32] bg-[#121419] px-3 py-2 text-xs">
          <Droplets className="w-4 h-4 text-sky-400" />
          <span>Water:</span>
          <button
            onClick={() => setWaterLiters((w) => Math.max(0, Number((w - 0.5).toFixed(1))))}
            className="px-1.5 rounded bg-[#191C22] cursor-pointer"
          >
            -
          </button>
          <span className="font-bold text-[#C6FF45]">{waterLiters}L</span>
          <button
            onClick={() => setWaterLiters((w) => Number((w + 0.5).toFixed(1)))}
            className="px-1.5 rounded bg-[#191C22] cursor-pointer"
          >
            +
          </button>
        </div>
      </div>

      {!plan || !version ? (
        <EmptyState
          icon={Utensils}
          title="No approved diet plan yet"
          description="Your coach is preparing your personalized Tamil Nadu meal plan."
        />
      ) : (
        <>
          <Card className="grid grid-cols-4 gap-2 text-center">
            <div>
              <p className="text-[11px] text-[#90949E]">Calories</p>
              <p className="text-base font-bold text-[#C6FF45]">
                {version.target_calories}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#90949E]">Protein</p>
              <p className="text-base font-bold">{version.target_protein_g}g</p>
            </div>
            <div>
              <p className="text-[11px] text-[#90949E]">Carbs</p>
              <p className="text-base font-bold">{version.target_carbs_g}g</p>
            </div>
            <div>
              <p className="text-[11px] text-[#90949E]">Fat</p>
              <p className="text-base font-bold">{version.target_fat_g}g</p>
            </div>
          </Card>

          <div className="space-y-3">
            {meals.map((meal) => {
              const done = Boolean(completedMeals[meal.id]);
              return (
                <Card
                  key={meal.id}
                  className={done ? "border-[#C6FF45]/40" : ""}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <p className="text-sm font-semibold">
                        {meal.meal_category.replace(/_/g, " ")}
                      </p>
                      <p className="text-xs text-[#90949E]">{meal.meal_time}</p>
                    </div>
                    {done ? (
                      <Badge variant="lime">
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                        Completed
                      </Badge>
                    ) : (
                      <Button
                        variant="secondary"
                        className="py-1.5 px-3 text-xs"
                        onClick={() => markMealCompleted(meal, version.id)}
                      >
                        Mark Completed
                      </Button>
                    )}
                  </div>

                  <div className="space-y-1.5 mt-3">
                    {meal.meal_food_items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-xl bg-[#191C22] px-3 py-2 text-xs"
                      >
                        <span className="font-medium text-white">
                          {item.custom_food_name || "Food Item"} (
                          {item.quantity} {item.unit})
                        </span>
                        <span className="text-[#90949E]">
                          {item.calories_kcal} kcal &bull; P:{item.protein_g}g
                        </span>
                      </div>
                    ))}
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
