export type UserRole =
  | "SUPER_ADMIN"
  | "COACH"
  | "ATHLETE"
  | "AUTHORIZED_HEALTHCARE_PROFESSIONAL";

export type FitnessGoal =
  | "MUSCLE_HYPERTROPHY"
  | "FAT_LOSS"
  | "STRENGTH_DEVELOPMENT"
  | "LEAN_MUSCLE_DEVELOPMENT"
  | "GENERAL_FITNESS"
  | "ENDURANCE"
  | "ATHLETIC_PERFORMANCE"
  | "MAINTENANCE";

export type FoodPreference = "VEGETARIAN" | "NON_VEGETARIAN" | "EGGETARIAN";
export type BudgetTier = "ECONOMICAL" | "MODERATE" | "FLEXIBLE";
export type PlanStatus = "DRAFT" | "APPROVED" | "ARCHIVED";

export type ActivityLevel =
  | "SEDENTARY"
  | "LIGHT"
  | "MODERATE"
  | "ACTIVE"
  | "VERY_ACTIVE";

export type TrainingExperience = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

export type MealCategory =
  | "EARLY_MORNING"
  | "BREAKFAST"
  | "MID_MORNING"
  | "LUNCH"
  | "EVENING_SNACK"
  | "PRE_WORKOUT"
  | "POST_WORKOUT"
  | "DINNER"
  | "BEFORE_BED";

export type MuscleGroup =
  | "CHEST"
  | "BACK"
  | "SHOULDERS"
  | "BICEPS"
  | "TRICEPS"
  | "LEGS"
  | "CORE"
  | "CARDIO";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Athlete {
  id: string;
  profile_id: string | null;
  full_name: string;
  avatar_path: string | null;
  date_of_birth: string | null;
  sex: "MALE" | "FEMALE" | "OTHER" | "PREFER_NOT_TO_SAY" | null;
  height_cm: number | null;
  current_weight_kg: number | null;
  fitness_experience: TrainingExperience;
  activity_level: ActivityLevel;
  fitness_goal: FitnessGoal;
  food_preference: FoodPreference;
  allow_eggs: boolean;
  allow_dairy: boolean;
  food_allergies: string;
  food_restrictions: string;
  daily_food_budget_inr: number;
  budget_tier: BudgetTier;
  start_date: string;
  contact_phone: string;
  contact_email: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  injuries_restrictions: string;
  available_equipment: string[];
  training_days_per_week: number;
  session_duration_min: number;
  is_archived: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface BodyMeasurement {
  id: string;
  athlete_id: string;
  weight_kg: number;
  height_cm: number | null;
  body_fat_pct: number | null;
  chest_cm: number | null;
  waist_cm: number | null;
  arms_cm: number | null;
  thighs_cm: number | null;
  shoulders_cm: number | null;
  measurement_date: string;
  notes: string;
  recorded_by: string | null;
  created_at: string;
}

export interface FoodItem {
  id: string;
  name: string;
  local_name_tamil: string;
  category: "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK" | "PROTEIN" | "BEVERAGE";
  food_type: "VEG" | "NON_VEG" | "EGG";
  contains_dairy: boolean;
  contains_egg: boolean;
  serving_size: string;
  serving_weight_g: number;
  piece_weight_g?: number | null;
  image_url?: string | null;
  meal_categories?: string[];
  default_quantity: number;
  default_unit: string;
  cooking_method: string;
  approx_cost_inr: number;
  budget_tier: BudgetTier;
  is_tamil_nadu_staple: boolean;
  nutrition_data_source: string;
  is_estimate: boolean;
  is_active: boolean;
  food_nutrition?: {
    calories_kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g: number;
    sodium_mg: number;
  } | null;
}

export interface Exercise {
  id: string;
  name: string;
  muscle_group: MuscleGroup;
  secondary_muscles: string[];
  equipment: string;
  difficulty_level: TrainingExperience;
  instructions: string;
  default_sets: number;
  default_reps: string;
  default_rest_sec: number;
  media_reference: string;
  is_custom: boolean;
}

export interface MedicationRecord {
  id: string;
  athlete_id: string;
  prescription_id: string | null;
  medication_name: string;
  brand_name: string;
  compound_name: string;
  prescribed_quantity: string;
  prescribed_unit: string;
  prescribing_doctor: string;
  clinician_directions: string;
  is_active: boolean;
  created_at: string;
}

export interface MedicationAdminLog {
  id: string;
  medication_record_id: string;
  athlete_id: string;
  administered_quantity_ml: number;
  administered_unit: string;
  administration_date: string;
  administration_time: string;
  administration_notes: string;
  recorded_by: string;
  created_at: string;
}

export interface Appointment {
  id: string;
  athlete_id: string;
  title: string;
  appointment_type:
    | "WORKOUT"
    | "DIET_REVIEW"
    | "MEASUREMENT"
    | "DOCTOR"
    | "CLINICIAN_MEDICATION";
  scheduled_at: string;
  duration_min: number;
  status: "SCHEDULED" | "COMPLETED" | "CANCELLED" | "MISSED";
  is_sensitive_medical: boolean;
  public_summary: string;
  private_notes: string;
}
