"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import { Card, Button, Input, Select, Badge } from "@/components/shared/ui";

const STEPS = [
  "1. Personal Details",
  "2. Body Measurements",
  "3. Fitness Goals",
  "4. Diet Preferences",
  "5. Lifestyle & Activity",
  "6. Health & Safety",
];

export default function ClientOnboardingPage() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [completedProfile, setCompletedProfile] = useState<{
    bmi: number | null;
    bmiNote: string;
    targets: {
      bmrKcal: number;
      tdeeKcal: number;
      targetCalories: number;
      proteinGrams: number;
      carbsGrams: number;
      fatGrams: number;
    } | null;
  } | null>(null);

  const [form, setForm] = useState({
    full_name: "",
    date_of_birth: "",
    sex: "PREFER_NOT_TO_SAY",
    contact_phone: "",
    contact_email: "",
    location: "",
    height_cm: "",
    current_weight_kg: "",
    target_weight_kg: "",
    waist_cm: "",
    hip_cm: "",
    chest_cm: "",
    body_fat_pct: "",
    fitness_goal: "MUSCLE_HYPERTROPHY",
    target_timeline_weeks: "12",
    fitness_experience: "BEGINNER",
    dietary_preference_detail: "NON_VEGETARIAN",
    preferred_cuisine: "South Indian / Tamil Nadu",
    south_indian_preference: true,
    daily_food_budget_inr: "250",
    food_allergies: "",
    food_dislikes: "",
    meal_frequency: "6",
    meal_timings: "08:00, 11:00, 13:15, 16:30, 17:30, 20:30",
    food_availability: "Home & Local Market",
    cooking_facilities: "Full Home Kitchen",
    occupation: "",
    activity_level: "MODERATE",
    avg_sleep_hours: "7.5",
    preferred_workout_time: "Morning",
    workout_location: "GYM",
    training_days_per_week: "5",
    health_conditions: "",
    injuries_restrictions: "",
    food_restrictions: "",
  });

  useEffect(() => {
    fetch("/api/client/onboarding")
      .then((r) => r.json())
      .then((d) => {
        if (d.athlete) {
          const a = d.athlete;
          setStep(Math.min(6, Math.max(1, a.onboarding_step || 1)));
          setForm((prev) => ({
            ...prev,
            full_name: a.full_name ?? "",
            date_of_birth: a.date_of_birth ?? "",
            sex: a.sex ?? "PREFER_NOT_TO_SAY",
            contact_phone: a.contact_phone ?? "",
            contact_email: a.contact_email ?? "",
            location: a.location ?? "",
            height_cm: a.height_cm ? String(a.height_cm) : "",
            current_weight_kg: a.current_weight_kg
              ? String(a.current_weight_kg)
              : "",
            target_weight_kg: a.target_weight_kg
              ? String(a.target_weight_kg)
              : "",
            hip_cm: a.hip_cm ? String(a.hip_cm) : "",
            fitness_goal: a.fitness_goal ?? "MUSCLE_HYPERTROPHY",
            target_timeline_weeks: a.target_timeline_weeks
              ? String(a.target_timeline_weeks)
              : "12",
            fitness_experience: a.fitness_experience ?? "BEGINNER",
            dietary_preference_detail:
              a.dietary_preference_detail ?? "NON_VEGETARIAN",
            preferred_cuisine:
              a.preferred_cuisine ?? "South Indian / Tamil Nadu",
            south_indian_preference: a.south_indian_preference ?? true,
            daily_food_budget_inr: a.daily_food_budget_inr
              ? String(a.daily_food_budget_inr)
              : "250",
            food_allergies: a.food_allergies ?? "",
            food_dislikes: a.food_dislikes ?? "",
            meal_frequency: a.meal_frequency ? String(a.meal_frequency) : "6",
            meal_timings: a.meal_timings ?? prev.meal_timings,
            food_availability: a.food_availability ?? prev.food_availability,
            cooking_facilities:
              a.cooking_facilities ?? prev.cooking_facilities,
            occupation: a.occupation ?? "",
            activity_level: a.activity_level ?? "MODERATE",
            avg_sleep_hours: a.avg_sleep_hours
              ? String(a.avg_sleep_hours)
              : "7.5",
            preferred_workout_time: a.preferred_workout_time ?? "Morning",
            workout_location: a.workout_location ?? "GYM",
            training_days_per_week: a.training_days_per_week
              ? String(a.training_days_per_week)
              : "5",
            health_conditions: a.health_conditions ?? "",
            injuries_restrictions: a.injuries_restrictions ?? "",
            food_restrictions: a.food_restrictions ?? "",
          }));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function saveProgress(action: "SAVE_STEP" | "COMPLETE", nextStep: number) {
    setSaving(true);
    try {
      const res = await fetch("/api/client/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          onboarding_step: nextStep,
          data: form,
        }),
      });
      const data = await res.json();
      if (res.ok && action === "COMPLETE") {
        setCompletedProfile(data.assessment);
      } else if (res.ok) {
        setStep(nextStep);
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-[#90949E]">Loading assessment...</p>;
  }

  if (completedProfile) {
    return (
      <Card className="space-y-5 border-[#C6FF45]/40">
        <div className="flex items-center gap-2">
          <Badge variant="lime">
            <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
            Assessment Completed
          </Badge>
        </div>
        <h1 className="text-xl font-bold">Your Estimated Fitness Profile</h1>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-center">
          <div className="rounded-xl bg-[#191C22] p-3">
            <p className="text-[11px] text-[#90949E]">BMI</p>
            <p className="text-lg font-bold text-white">
              {completedProfile.bmi ?? "—"}
            </p>
          </div>
          <div className="rounded-xl bg-[#191C22] p-3">
            <p className="text-[11px] text-[#90949E]">Est. BMR / TDEE</p>
            <p className="text-lg font-bold text-white">
              {completedProfile.targets
                ? `${completedProfile.targets.bmrKcal} / ${completedProfile.targets.tdeeKcal}`
                : "—"}
            </p>
          </div>
          <div className="rounded-xl bg-[#191C22] p-3">
            <p className="text-[11px] text-[#90949E]">Daily Calories</p>
            <p className="text-lg font-bold text-[#C6FF45]">
              {completedProfile.targets?.targetCalories ?? "—"} kcal
            </p>
          </div>
          <div className="rounded-xl bg-[#191C22] p-3">
            <p className="text-[11px] text-[#90949E]">Protein Target</p>
            <p className="text-lg font-bold">
              {completedProfile.targets?.proteinGrams ?? "—"}g
            </p>
          </div>
          <div className="rounded-xl bg-[#191C22] p-3">
            <p className="text-[11px] text-[#90949E]">Carbs Target</p>
            <p className="text-lg font-bold">
              {completedProfile.targets?.carbsGrams ?? "—"}g
            </p>
          </div>
          <div className="rounded-xl bg-[#191C22] p-3">
            <p className="text-[11px] text-[#90949E]">Fat Target</p>
            <p className="text-lg font-bold">
              {completedProfile.targets?.fatGrams ?? "—"}g
            </p>
          </div>
        </div>
        <p className="text-xs text-[#90949E]">{completedProfile.bmiNote}</p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/client/dashboard"
            className="inline-flex items-center gap-2 rounded-xl bg-[#C6FF45] text-[#08090B] font-semibold text-xs px-5 py-2.5"
          >
            Open My Dashboard
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/client/diet"
            className="inline-flex items-center gap-2 rounded-xl border border-[#272B32] bg-[#191C22] text-white text-xs px-5 py-2.5"
          >
            Go to Diet &amp; AI Assistant
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#C6FF45]" />
            Client Fitness Assessment
          </h1>
          <p className="text-xs text-[#90949E]">{STEPS[step - 1]}</p>
        </div>
        <Link
          href="/client/dashboard"
          className="text-xs text-[#90949E] hover:text-white"
        >
          Back to Dashboard
        </Link>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2 rounded-full bg-[#191C22] overflow-hidden">
        <div
          className="h-full bg-[#C6FF45] transition-all duration-300"
          style={{ width: `${(step / 6) * 100}%` }}
        />
      </div>

      <Card className="space-y-4">
        {step === 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Full Name *"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            />
            <Input
              label="Date of Birth *"
              type="date"
              value={form.date_of_birth}
              onChange={(e) =>
                setForm({ ...form, date_of_birth: e.target.value })
              }
            />
            <Select
              label="Gender (Optional — used only for BMR formula)"
              value={form.sex}
              onChange={(e) => setForm({ ...form, sex: e.target.value })}
            >
              <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </Select>
            <Input
              label="Phone Number"
              value={form.contact_phone}
              onChange={(e) =>
                setForm({ ...form, contact_phone: e.target.value })
              }
            />
            <Input
              label="Email"
              type="email"
              value={form.contact_email}
              onChange={(e) =>
                setForm({ ...form, contact_email: e.target.value })
              }
            />
            <Input
              label="Location (City / District)"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="e.g. Chennai, Coimbatore, Madurai"
            />
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Height (cm) *"
              type="number"
              step="0.1"
              value={form.height_cm}
              onChange={(e) => setForm({ ...form, height_cm: e.target.value })}
            />
            <Input
              label="Current Weight (kg) *"
              type="number"
              step="0.1"
              value={form.current_weight_kg}
              onChange={(e) =>
                setForm({ ...form, current_weight_kg: e.target.value })
              }
            />
            <Input
              label="Target Weight (kg)"
              type="number"
              step="0.1"
              value={form.target_weight_kg}
              onChange={(e) =>
                setForm({ ...form, target_weight_kg: e.target.value })
              }
            />
            <Input
              label="Waist (cm, optional)"
              type="number"
              step="0.1"
              value={form.waist_cm}
              onChange={(e) => setForm({ ...form, waist_cm: e.target.value })}
            />
            <Input
              label="Hip (cm, optional)"
              type="number"
              step="0.1"
              value={form.hip_cm}
              onChange={(e) => setForm({ ...form, hip_cm: e.target.value })}
            />
            <Input
              label="Chest (cm, optional)"
              type="number"
              step="0.1"
              value={form.chest_cm}
              onChange={(e) => setForm({ ...form, chest_cm: e.target.value })}
            />
            <Input
              label="Body Fat % (optional)"
              type="number"
              step="0.1"
              value={form.body_fat_pct}
              onChange={(e) =>
                setForm({ ...form, body_fat_pct: e.target.value })
              }
            />
          </div>
        )}

        {step === 3 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Primary Fitness Goal *"
              value={form.fitness_goal}
              onChange={(e) =>
                setForm({ ...form, fitness_goal: e.target.value })
              }
            >
              <option value="MUSCLE_HYPERTROPHY">Muscle Gain</option>
              <option value="FAT_LOSS">Fat Loss</option>
              <option value="LEAN_MUSCLE_DEVELOPMENT">
                Lean Muscle Development
              </option>
              <option value="MAINTENANCE">Weight Maintenance</option>
              <option value="STRENGTH_DEVELOPMENT">Strength Development</option>
              <option value="GENERAL_FITNESS">General Fitness</option>
            </Select>
            <Input
              label="Target Timeline (Weeks)"
              type="number"
              value={form.target_timeline_weeks}
              onChange={(e) =>
                setForm({ ...form, target_timeline_weeks: e.target.value })
              }
            />
            <Select
              label="Previous Fitness Experience"
              value={form.fitness_experience}
              onChange={(e) =>
                setForm({ ...form, fitness_experience: e.target.value })
              }
            >
              <option value="BEGINNER">Beginner</option>
              <option value="INTERMEDIATE">Intermediate</option>
              <option value="ADVANCED">Advanced</option>
            </Select>
          </div>
        )}

        {step === 4 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Dietary Preference *"
              value={form.dietary_preference_detail}
              onChange={(e) =>
                setForm({
                  ...form,
                  dietary_preference_detail: e.target.value,
                })
              }
            >
              <option value="NON_VEGETARIAN">Non-Vegetarian</option>
              <option value="VEGETARIAN">Vegetarian</option>
              <option value="VEGETARIAN_EGGS">Vegetarian with Eggs</option>
              <option value="VEGAN">Vegan</option>
            </Select>
            <Input
              label="Daily Food Budget (INR)"
              type="number"
              value={form.daily_food_budget_inr}
              onChange={(e) =>
                setForm({ ...form, daily_food_budget_inr: e.target.value })
              }
            />
            <Input
              label="Preferred Cuisine"
              value={form.preferred_cuisine}
              onChange={(e) =>
                setForm({ ...form, preferred_cuisine: e.target.value })
              }
            />
            <Input
              label="Food Allergies"
              value={form.food_allergies}
              onChange={(e) =>
                setForm({ ...form, food_allergies: e.target.value })
              }
            />
            <Input
              label="Food Dislikes"
              value={form.food_dislikes}
              onChange={(e) =>
                setForm({ ...form, food_dislikes: e.target.value })
              }
            />
            <Input
              label="Cooking Facilities"
              value={form.cooking_facilities}
              onChange={(e) =>
                setForm({ ...form, cooking_facilities: e.target.value })
              }
            />
          </div>
        )}

        {step === 5 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Occupation"
              value={form.occupation}
              onChange={(e) => setForm({ ...form, occupation: e.target.value })}
            />
            <Select
              label="Activity Level *"
              value={form.activity_level}
              onChange={(e) =>
                setForm({ ...form, activity_level: e.target.value })
              }
            >
              <option value="SEDENTARY">Sedentary</option>
              <option value="LIGHT">Lightly Active</option>
              <option value="MODERATE">Moderately Active</option>
              <option value="ACTIVE">Very Active</option>
              <option value="VERY_ACTIVE">Athlete / Extra Active</option>
            </Select>
            <Input
              label="Average Sleep (hours)"
              type="number"
              step="0.5"
              value={form.avg_sleep_hours}
              onChange={(e) =>
                setForm({ ...form, avg_sleep_hours: e.target.value })
              }
            />
            <Input
              label="Preferred Workout Time"
              value={form.preferred_workout_time}
              onChange={(e) =>
                setForm({ ...form, preferred_workout_time: e.target.value })
              }
            />
            <Select
              label="Gym or Home Workout"
              value={form.workout_location}
              onChange={(e) =>
                setForm({ ...form, workout_location: e.target.value })
              }
            >
              <option value="GYM">Gym</option>
              <option value="HOME">Home Workout</option>
              <option value="BOTH">Both Gym &amp; Home</option>
            </Select>
            <Input
              label="Available Workout Days / Week"
              type="number"
              min={1}
              max={7}
              value={form.training_days_per_week}
              onChange={(e) =>
                setForm({ ...form, training_days_per_week: e.target.value })
              }
            />
          </div>
        )}

        {step === 6 && (
          <div className="space-y-3">
            <p className="text-xs text-[#90949E]">
              Health questions are optional and help your coach avoid unsafe
              exercises or restricted foods.
            </p>
            <Input
              label="Existing Health Conditions (Optional)"
              value={form.health_conditions}
              onChange={(e) =>
                setForm({ ...form, health_conditions: e.target.value })
              }
            />
            <Input
              label="Previous Injuries / Physical Limitations (Optional)"
              value={form.injuries_restrictions}
              onChange={(e) =>
                setForm({ ...form, injuries_restrictions: e.target.value })
              }
            />
            <Input
              label="Clinician Dietary / Exercise Restrictions (Optional)"
              value={form.food_restrictions}
              onChange={(e) =>
                setForm({ ...form, food_restrictions: e.target.value })
              }
            />
          </div>
        )}

        <div className="flex items-center justify-between pt-4 border-t border-[#272B32]">
          <Button
            type="button"
            variant="secondary"
            disabled={step === 1 || saving}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
          >
            <ArrowLeft className="w-4 h-4" />
            Previous
          </Button>

          {step < 6 ? (
            <Button
              type="button"
              loading={saving}
              onClick={() => saveProgress("SAVE_STEP", step + 1)}
            >
              Save &amp; Next
              <ArrowRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button
              type="button"
              loading={saving}
              onClick={() => saveProgress("COMPLETE", 6)}
            >
              <CheckCircle2 className="w-4 h-4" />
              Complete Assessment
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
