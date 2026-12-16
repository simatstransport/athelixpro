"use client";

import React, { useEffect, useState } from "react";
import { ClipboardCheck, ArrowRight } from "lucide-react";
import type {
  MissingFieldKey,
  ProgrammeType,
} from "@/lib/calculations/onboarding";
import { Card, Button, Input, Select, Badge } from "@/components/shared/ui";

const FIELD_META: Record<
  MissingFieldKey,
  { label: string; type: "text" | "number" | "date" | "select"; options?: { value: string; label: string }[] }
> = {
  date_of_birth: { label: "Date of Birth *", type: "date" },
  height_cm: { label: "Height (cm) *", type: "number" },
  current_weight_kg: { label: "Current Weight (kg) *", type: "number" },
  fitness_goal: {
    label: "Fitness Goal *",
    type: "select",
    options: [
      { value: "MUSCLE_HYPERTROPHY", label: "Muscle Gain" },
      { value: "FAT_LOSS", label: "Fat Loss" },
      { value: "LEAN_MUSCLE_DEVELOPMENT", label: "Lean Muscle Development" },
      { value: "MAINTENANCE", label: "Weight Maintenance" },
      { value: "STRENGTH_DEVELOPMENT", label: "Strength Development" },
      { value: "GENERAL_FITNESS", label: "General Fitness" },
    ],
  },
  dietary_preference_detail: {
    label: "Dietary Preference *",
    type: "select",
    options: [
      { value: "NON_VEGETARIAN", label: "Non-Vegetarian" },
      { value: "VEGETARIAN", label: "Vegetarian" },
      { value: "VEGETARIAN_EGGS", label: "Vegetarian with Eggs" },
      { value: "VEGAN", label: "Vegan" },
    ],
  },
  activity_level: {
    label: "Activity Level *",
    type: "select",
    options: [
      { value: "SEDENTARY", label: "Sedentary" },
      { value: "LIGHT", label: "Lightly Active" },
      { value: "MODERATE", label: "Moderately Active" },
      { value: "ACTIVE", label: "Very Active" },
      { value: "VERY_ACTIVE", label: "Athlete / Extra Active" },
    ],
  },
  daily_food_budget_inr: {
    label: "Daily Food Budget (INR) *",
    type: "number",
  },
  fitness_experience: {
    label: "Fitness Experience *",
    type: "select",
    options: [
      { value: "BEGINNER", label: "Beginner" },
      { value: "INTERMEDIATE", label: "Intermediate" },
      { value: "ADVANCED", label: "Advanced" },
    ],
  },
  workout_location: {
    label: "Workout Preference *",
    type: "select",
    options: [
      { value: "GYM", label: "Gym" },
      { value: "HOME", label: "Home Workout" },
      { value: "BOTH", label: "Both Gym & Home" },
    ],
  },
  training_days_per_week: {
    label: "Available Workout Days / Week *",
    type: "number",
  },
  injuries_restrictions: {
    label: "Injuries or Physical Limitations (optional)",
    type: "text",
  },
};

export function ProgrammeCompletionGate({
  programme,
  title,
  children,
}: {
  programme: ProgrammeType;
  title: string;
  children: React.ReactNode;
}) {
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState<MissingFieldKey[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/client/onboarding")
      .then((r) => r.json())
      .then((d) => {
        const list: MissingFieldKey[] =
          d.missingByProgramme?.[programme] ?? [];
        setMissing(list);
        if (d.athlete) {
          const initial: Record<string, string> = {};
          for (const k of list) {
            initial[k] = d.athlete[k] ? String(d.athlete[k]) : "";
          }
          if (programme === "DIET") {
            initial.food_allergies = d.athlete.food_allergies ?? "";
            initial.target_weight_kg = d.athlete.target_weight_kg
              ? String(d.athlete.target_weight_kg)
              : "";
          }
          if (programme === "WORKOUT") {
            initial.injuries_restrictions =
              d.athlete.injuries_restrictions ?? "";
          }
          setValues(initial);
        }
      })
      .finally(() => setLoading(false));
  }, [programme]);

  if (loading) {
    return (
      <p className="text-xs text-[#90949E]">
        Checking programme requirements...
      </p>
    );
  }

  if (missing.length === 0) {
    return <>{children}</>;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/client/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "PROGRAMME_COMPLETE",
          programme,
          data: values,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Please complete all required fields.");
        return;
      }
      setMissing(data.missingByProgramme?.[programme] ?? []);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="border-[#C6FF45]/40">
      <div className="flex items-center gap-2 mb-2">
        <Badge variant="lime">
          <ClipboardCheck className="w-3 h-3 mr-1" />
          Quick Profile Completion
        </Badge>
      </div>
      <h2 className="text-lg font-semibold text-white mb-1">
        Complete {missing.length} quick detail{missing.length > 1 ? "s" : ""} to
        start {title}
      </h2>
      <p className="text-xs text-[#90949E] mb-4">
        We only ask for the missing information needed for this programme. Your
        saved details are reused automatically.
      </p>

      {error && (
        <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {missing.map((key) => {
            const meta = FIELD_META[key];
            if (meta.type === "select" && meta.options) {
              return (
                <Select
                  key={key}
                  label={meta.label}
                  value={values[key] ?? meta.options[0].value}
                  onChange={(e) =>
                    setValues((p) => ({ ...p, [key]: e.target.value }))
                  }
                >
                  {meta.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              );
            }
            return (
              <Input
                key={key}
                label={meta.label}
                type={meta.type}
                required={!meta.label.includes("optional")}
                value={values[key] ?? ""}
                onChange={(e) =>
                  setValues((p) => ({ ...p, [key]: e.target.value }))
                }
              />
            );
          })}

          {programme === "DIET" && (
            <>
              <Input
                label="Food Allergies / Restrictions (optional)"
                value={values.food_allergies ?? ""}
                onChange={(e) =>
                  setValues((p) => ({ ...p, food_allergies: e.target.value }))
                }
                placeholder="e.g. peanuts, lactose"
              />
              <Input
                label="Target Weight (kg, optional)"
                type="number"
                step="0.1"
                value={values.target_weight_kg ?? ""}
                onChange={(e) =>
                  setValues((p) => ({ ...p, target_weight_kg: e.target.value }))
                }
              />
            </>
          )}

          {programme === "WORKOUT" && (
            <Input
              label="Injuries / Physical Limitations (optional)"
              value={values.injuries_restrictions ?? ""}
              onChange={(e) =>
                setValues((p) => ({
                  ...p,
                  injuries_restrictions: e.target.value,
                }))
              }
              placeholder="e.g. knee pain, none"
            />
          )}
        </div>

        <div className="pt-2 flex justify-end">
          <Button type="submit" loading={saving}>
            Save &amp; Continue to {title}
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </form>
    </Card>
  );
}
