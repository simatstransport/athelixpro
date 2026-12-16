import { calculateAge } from "../utils";
import { calculateNutritionTargets } from "./nutrition";
import type { ActivityLevel, FitnessGoal, TrainingExperience } from "../../types/database";

export type ProgrammeType = "DIET" | "WORKOUT" | "PROGRESS";

export type MissingFieldKey =
  | "date_of_birth"
  | "height_cm"
  | "current_weight_kg"
  | "fitness_goal"
  | "dietary_preference_detail"
  | "activity_level"
  | "daily_food_budget_inr"
  | "fitness_experience"
  | "workout_location"
  | "training_days_per_week"
  | "injuries_restrictions";

export interface OnboardingAthleteSnapshot {
  id: string;
  full_name: string;
  date_of_birth: string | null;
  sex: "MALE" | "FEMALE" | "OTHER" | "PREFER_NOT_TO_SAY" | null;
  height_cm: number | null;
  current_weight_kg: number | null;
  target_weight_kg?: number | null;
  fitness_experience: TrainingExperience;
  activity_level: ActivityLevel;
  fitness_goal: FitnessGoal;
  food_preference: string;
  dietary_preference_detail?: string;
  food_allergies?: string;
  food_restrictions?: string;
  daily_food_budget_inr: number;
  workout_location?: string;
  training_days_per_week: number;
  injuries_restrictions?: string;
  health_conditions?: string;
  onboarding_status?: string;
  assessment_status?: string;
}

export function getMissingFieldsForProgramme(
  athlete: OnboardingAthleteSnapshot,
  programme: ProgrammeType
): MissingFieldKey[] {
  const missing: MissingFieldKey[] = [];
  const age = calculateAge(athlete.date_of_birth);

  if (programme === "DIET") {
    if (!age || age < 12) missing.push("date_of_birth");
    if (!athlete.height_cm || Number(athlete.height_cm) <= 0) missing.push("height_cm");
    if (!athlete.current_weight_kg || Number(athlete.current_weight_kg) <= 0)
      missing.push("current_weight_kg");
    if (!athlete.fitness_goal) missing.push("fitness_goal");
    if (!athlete.dietary_preference_detail && !athlete.food_preference)
      missing.push("dietary_preference_detail");
    if (!athlete.activity_level) missing.push("activity_level");
    if (!athlete.daily_food_budget_inr || Number(athlete.daily_food_budget_inr) < 50)
      missing.push("daily_food_budget_inr");
  } else if (programme === "WORKOUT") {
    if (!age || age < 12) missing.push("date_of_birth");
    if (!athlete.current_weight_kg || Number(athlete.current_weight_kg) <= 0)
      missing.push("current_weight_kg");
    if (!athlete.height_cm || Number(athlete.height_cm) <= 0) missing.push("height_cm");
    if (!athlete.fitness_goal) missing.push("fitness_goal");
    if (!athlete.fitness_experience) missing.push("fitness_experience");
    if (!athlete.workout_location) missing.push("workout_location");
    if (!athlete.training_days_per_week || athlete.training_days_per_week < 1)
      missing.push("training_days_per_week");
  } else if (programme === "PROGRESS") {
    if (!athlete.current_weight_kg || Number(athlete.current_weight_kg) <= 0)
      missing.push("current_weight_kg");
    if (!athlete.height_cm || Number(athlete.height_cm) <= 0) missing.push("height_cm");
  }

  return missing;
}

export function computeOnboardingCompletionPct(
  athlete: OnboardingAthleteSnapshot
): number {
  const checks = [
    Boolean(athlete.full_name?.trim()),
    Boolean(athlete.date_of_birth),
    Boolean(athlete.height_cm && Number(athlete.height_cm) > 0),
    Boolean(athlete.current_weight_kg && Number(athlete.current_weight_kg) > 0),
    Boolean(athlete.fitness_goal),
    Boolean(athlete.fitness_experience),
    Boolean(athlete.activity_level),
    Boolean(athlete.dietary_preference_detail || athlete.food_preference),
    Boolean(athlete.daily_food_budget_inr && Number(athlete.daily_food_budget_inr) >= 50),
    Boolean(athlete.workout_location && athlete.training_days_per_week >= 1),
  ];
  const passed = checks.filter(Boolean).length;
  return Math.round((passed / checks.length) * 100);
}

export function computeFitnessAssessment(athlete: OnboardingAthleteSnapshot) {
  const weight = Number(athlete.current_weight_kg ?? 0);
  const height = Number(athlete.height_cm ?? 0);
  const age = calculateAge(athlete.date_of_birth) ?? 25;

  const bmi =
    weight > 0 && height > 0
      ? Number((weight / Math.pow(height / 100, 2)).toFixed(1))
      : null;

  if (weight <= 0 || height <= 0) {
    return {
      bmi,
      targets: null,
      bmiNote:
        "BMI is a general screening ratio only and is not a complete assessment of fitness or body composition.",
    };
  }

  const targets = calculateNutritionTargets({
    weightKg: weight,
    heightCm: height,
    ageYears: age,
    sex: athlete.sex,
    activityLevel: athlete.activity_level,
    fitnessGoal: athlete.fitness_goal,
    hasMedicalCondition: Boolean(athlete.health_conditions?.trim()),
  });

  return {
    bmi,
    targets,
    bmiNote:
      "BMI is a general screening ratio only and is not a complete assessment of fitness or body composition. Coach/professional review is required before publishing targets.",
  };
}
