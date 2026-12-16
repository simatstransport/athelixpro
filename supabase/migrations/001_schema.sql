-- ============================================================================
-- ATHLETIX PRO - Complete PostgreSQL Schema (Migration 001)
-- ============================================================================
-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- ENUMS
-- ============================================================================
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM (
    'SUPER_ADMIN',
    'COACH',
    'ATHLETE',
    'AUTHORIZED_HEALTHCARE_PROFESSIONAL'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE fitness_goal_type AS ENUM (
    'MUSCLE_HYPERTROPHY',
    'FAT_LOSS',
    'STRENGTH_DEVELOPMENT',
    'LEAN_MUSCLE_DEVELOPMENT',
    'GENERAL_FITNESS',
    'ENDURANCE',
    'ATHLETIC_PERFORMANCE',
    'MAINTENANCE'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE food_preference_type AS ENUM (
    'VEGETARIAN',
    'NON_VEGETARIAN',
    'EGGETARIAN'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE budget_tier_type AS ENUM (
    'ECONOMICAL',
    'MODERATE',
    'FLEXIBLE'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE plan_status_type AS ENUM (
    'DRAFT',
    'APPROVED',
    'ARCHIVED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE consent_type_enum AS ENUM (
    'GENERAL_TRAINING',
    'NUTRITION_DATA',
    'MEDICAL_RECORDS',
    'PROGRESS_PHOTOS'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================================
-- HELPER: updated_at trigger
-- ============================================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 1. PROFILES (synced from auth.users; role cannot be self-escalated)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  role user_role NOT NULL DEFAULT 'ATHLETE',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Auto-create profile on Supabase Auth signup (always defaults to ATHLETE)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(COALESCE(NEW.email, 'user'), '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url',
    'ATHLETE'
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.profiles.avatar_url);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 2. ATHLETES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.athletes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  avatar_path TEXT,
  date_of_birth DATE,
  sex TEXT CHECK (sex IN ('MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY')),
  height_cm NUMERIC(5,2) CHECK (height_cm IS NULL OR (height_cm > 50 AND height_cm < 260)),
  current_weight_kg NUMERIC(5,2) CHECK (current_weight_kg IS NULL OR (current_weight_kg > 20 AND current_weight_kg < 350)),
  fitness_experience TEXT NOT NULL DEFAULT 'BEGINNER' CHECK (fitness_experience IN ('BEGINNER', 'INTERMEDIATE', 'ADVANCED')),
  activity_level TEXT NOT NULL DEFAULT 'MODERATE' CHECK (activity_level IN ('SEDENTARY', 'LIGHT', 'MODERATE', 'ACTIVE', 'VERY_ACTIVE')),
  fitness_goal fitness_goal_type NOT NULL DEFAULT 'GENERAL_FITNESS',
  food_preference food_preference_type NOT NULL DEFAULT 'NON_VEGETARIAN',
  allow_eggs BOOLEAN NOT NULL DEFAULT TRUE,
  allow_dairy BOOLEAN NOT NULL DEFAULT TRUE,
  food_allergies TEXT DEFAULT '',
  food_restrictions TEXT DEFAULT '',
  daily_food_budget_inr NUMERIC(8,2) NOT NULL DEFAULT 250 CHECK (daily_food_budget_inr >= 50),
  budget_tier budget_tier_type NOT NULL DEFAULT 'MODERATE',
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  contact_phone TEXT DEFAULT '',
  contact_email TEXT DEFAULT '',
  emergency_contact_name TEXT DEFAULT '',
  emergency_contact_phone TEXT DEFAULT '',
  injuries_restrictions TEXT DEFAULT '',
  available_equipment TEXT[] NOT NULL DEFAULT ARRAY['BARBELL', 'DUMBBELL', 'CABLE', 'MACHINE', 'BODYWEIGHT'],
  training_days_per_week INTEGER NOT NULL DEFAULT 5 CHECK (training_days_per_week BETWEEN 1 AND 7),
  session_duration_min INTEGER NOT NULL DEFAULT 60 CHECK (session_duration_min BETWEEN 15 AND 180),
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_athletes_profile_id ON public.athletes(profile_id);
CREATE INDEX IF NOT EXISTS idx_athletes_archived ON public.athletes(is_archived);
DROP TRIGGER IF EXISTS trg_athletes_updated_at ON public.athletes;
CREATE TRIGGER trg_athletes_updated_at BEFORE UPDATE ON public.athletes FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 3. COACH_ATHLETE_RELATIONSHIPS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.coach_athlete_relationships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coach_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  is_primary BOOLEAN NOT NULL DEFAULT TRUE,
  medical_access_granted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (coach_id, athlete_id)
);

CREATE INDEX IF NOT EXISTS idx_coach_rel_coach ON public.coach_athlete_relationships(coach_id);
CREATE INDEX IF NOT EXISTS idx_coach_rel_athlete ON public.coach_athlete_relationships(athlete_id);
DROP TRIGGER IF EXISTS trg_coach_rel_updated_at ON public.coach_athlete_relationships;
CREATE TRIGGER trg_coach_rel_updated_at BEFORE UPDATE ON public.coach_athlete_relationships FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 4. ATHLETE_CONSENTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.athlete_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  consent_type consent_type_enum NOT NULL,
  granted BOOLEAN NOT NULL DEFAULT FALSE,
  granted_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  lawful_basis TEXT NOT NULL DEFAULT 'EXPLICIT_CONSENT',
  notes TEXT DEFAULT '',
  recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (athlete_id, consent_type)
);

DROP TRIGGER IF EXISTS trg_consents_updated_at ON public.athlete_consents;
CREATE TRIGGER trg_consents_updated_at BEFORE UPDATE ON public.athlete_consents FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 5. MEDICAL_PROFESSIONALS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.medical_professionals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID UNIQUE NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  license_number TEXT NOT NULL,
  specialty TEXT NOT NULL DEFAULT 'Sports Medicine',
  clinic_name TEXT DEFAULT '',
  contact_phone TEXT DEFAULT '',
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_med_prof_updated_at ON public.medical_professionals;
CREATE TRIGGER trg_med_prof_updated_at BEFORE UPDATE ON public.medical_professionals FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 6. PRESCRIPTIONS (RESTRICTED: NEVER VISIBLE TO ORDINARY ATHLETES)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.prescriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  clinician_name TEXT NOT NULL,
  clinician_license TEXT DEFAULT '',
  medical_professional_id UUID REFERENCES public.medical_professionals(id) ON DELETE SET NULL,
  issued_date DATE NOT NULL,
  valid_until DATE,
  document_path TEXT,
  clinical_notes TEXT DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_prescriptions_athlete ON public.prescriptions(athlete_id);
DROP TRIGGER IF EXISTS trg_prescriptions_updated_at ON public.prescriptions;
CREATE TRIGGER trg_prescriptions_updated_at BEFORE UPDATE ON public.prescriptions FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 7. MEDICATION_RECORDS (RESTRICTED: NEVER VISIBLE TO ORDINARY ATHLETES)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.medication_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  prescription_id UUID REFERENCES public.prescriptions(id) ON DELETE SET NULL,
  medication_name TEXT NOT NULL,
  brand_name TEXT DEFAULT '',
  compound_name TEXT DEFAULT '',
  prescribed_quantity TEXT NOT NULL,
  prescribed_unit TEXT NOT NULL DEFAULT 'mL',
  prescribing_doctor TEXT NOT NULL,
  clinician_directions TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_med_records_athlete ON public.medication_records(athlete_id);
DROP TRIGGER IF EXISTS trg_med_records_updated_at ON public.medication_records;
CREATE TRIGGER trg_med_records_updated_at BEFORE UPDATE ON public.medication_records FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 8. MEDICATION_ADMINISTRATION_LOGS (RESTRICTED: NEVER VISIBLE TO ATHLETES)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.medication_administration_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  medication_record_id UUID NOT NULL REFERENCES public.medication_records(id) ON DELETE CASCADE,
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  administered_quantity_ml NUMERIC(6,2) CHECK (administered_quantity_ml >= 0),
  administered_unit TEXT NOT NULL DEFAULT 'mL',
  administration_date DATE NOT NULL,
  administration_time TIME NOT NULL,
  administration_notes TEXT DEFAULT '',
  recorded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_med_admin_athlete_date ON public.medication_administration_logs(athlete_id, administration_date DESC);
DROP TRIGGER IF EXISTS trg_med_admin_updated_at ON public.medication_administration_logs;
CREATE TRIGGER trg_med_admin_updated_at BEFORE UPDATE ON public.medication_administration_logs FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 9. BODY_MEASUREMENTS (Append-only history: never overwrite old records)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.body_measurements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  weight_kg NUMERIC(5,2) NOT NULL CHECK (weight_kg > 20 AND weight_kg < 350),
  height_cm NUMERIC(5,2) CHECK (height_cm IS NULL OR (height_cm > 50 AND height_cm < 260)),
  body_fat_pct NUMERIC(4,1) CHECK (body_fat_pct IS NULL OR (body_fat_pct >= 2 AND body_fat_pct <= 70)),
  chest_cm NUMERIC(5,1),
  waist_cm NUMERIC(5,1),
  arms_cm NUMERIC(5,1),
  thighs_cm NUMERIC(5,1),
  shoulders_cm NUMERIC(5,1),
  measurement_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT DEFAULT '',
  recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_measurements_athlete_date ON public.body_measurements(athlete_id, measurement_date DESC);
DROP TRIGGER IF EXISTS trg_measurements_updated_at ON public.body_measurements;
CREATE TRIGGER trg_measurements_updated_at BEFORE UPDATE ON public.body_measurements FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 10. PROGRESS_PHOTOS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.progress_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  photo_path TEXT NOT NULL,
  photo_type TEXT NOT NULL DEFAULT 'FRONT' CHECK (photo_type IN ('FRONT', 'SIDE', 'BACK', 'OTHER')),
  taken_at DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT DEFAULT '',
  recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_progress_photos_athlete ON public.progress_photos(athlete_id, taken_at DESC);
DROP TRIGGER IF EXISTS trg_progress_photos_updated_at ON public.progress_photos;
CREATE TRIGGER trg_progress_photos_updated_at BEFORE UPDATE ON public.progress_photos FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 11. FOOD_DATABASE (Tamil Nadu Affordable Local Foods)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.food_database (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  local_name_tamil TEXT DEFAULT '',
  category TEXT NOT NULL CHECK (category IN ('BREAKFAST', 'LUNCH', 'DINNER', 'SNACK', 'PROTEIN', 'BEVERAGE')),
  food_type TEXT NOT NULL CHECK (food_type IN ('VEG', 'NON_VEG', 'EGG')),
  contains_dairy BOOLEAN NOT NULL DEFAULT FALSE,
  contains_egg BOOLEAN NOT NULL DEFAULT FALSE,
  serving_size TEXT NOT NULL,
  default_quantity NUMERIC(6,2) NOT NULL DEFAULT 1,
  default_unit TEXT NOT NULL DEFAULT 'serving',
  cooking_method TEXT NOT NULL DEFAULT 'Home-cooked',
  approx_cost_inr NUMERIC(7,2) NOT NULL CHECK (approx_cost_inr >= 0),
  budget_tier budget_tier_type NOT NULL DEFAULT 'ECONOMICAL',
  is_tamil_nadu_staple BOOLEAN NOT NULL DEFAULT TRUE,
  nutrition_data_source TEXT NOT NULL DEFAULT 'IFCT 2017 / NIN India',
  is_estimate BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_food_category ON public.food_database(category);
CREATE INDEX IF NOT EXISTS idx_food_type ON public.food_database(food_type);
DROP TRIGGER IF EXISTS trg_food_db_updated_at ON public.food_database;
CREATE TRIGGER trg_food_db_updated_at BEFORE UPDATE ON public.food_database FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 12. FOOD_NUTRITION (Per default_quantity / serving_size)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.food_nutrition (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  food_id UUID UNIQUE NOT NULL REFERENCES public.food_database(id) ON DELETE CASCADE,
  calories_kcal NUMERIC(7,2) NOT NULL CHECK (calories_kcal >= 0),
  protein_g NUMERIC(6,2) NOT NULL CHECK (protein_g >= 0),
  carbs_g NUMERIC(6,2) NOT NULL CHECK (carbs_g >= 0),
  fat_g NUMERIC(6,2) NOT NULL CHECK (fat_g >= 0),
  fiber_g NUMERIC(6,2) NOT NULL DEFAULT 0,
  sodium_mg NUMERIC(7,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_food_nutrition_updated_at ON public.food_nutrition;
CREATE TRIGGER trg_food_nutrition_updated_at BEFORE UPDATE ON public.food_nutrition FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 13. DIET_PLANS & 14. DIET_PLAN_VERSIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.diet_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  fitness_goal fitness_goal_type NOT NULL,
  food_preference food_preference_type NOT NULL,
  daily_budget_inr NUMERIC(8,2) NOT NULL DEFAULT 250,
  budget_tier budget_tier_type NOT NULL DEFAULT 'MODERATE',
  status plan_status_type NOT NULL DEFAULT 'DRAFT',
  current_version_id UUID,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_diet_plans_athlete ON public.diet_plans(athlete_id);
DROP TRIGGER IF EXISTS trg_diet_plans_updated_at ON public.diet_plans;
CREATE TRIGGER trg_diet_plans_updated_at BEFORE UPDATE ON public.diet_plans FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS public.diet_plan_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  diet_plan_id UUID NOT NULL REFERENCES public.diet_plans(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL DEFAULT 1,
  bmr_kcal NUMERIC(7,2) NOT NULL,
  tdee_kcal NUMERIC(7,2) NOT NULL,
  estimated_calories NUMERIC(7,2) NOT NULL,
  estimated_protein_g NUMERIC(6,2) NOT NULL,
  estimated_carbs_g NUMERIC(6,2) NOT NULL,
  estimated_fat_g NUMERIC(6,2) NOT NULL,
  target_calories NUMERIC(7,2) NOT NULL,
  target_protein_g NUMERIC(6,2) NOT NULL,
  target_carbs_g NUMERIC(6,2) NOT NULL,
  target_fat_g NUMERIC(6,2) NOT NULL,
  is_professionally_approved_targets BOOLEAN NOT NULL DEFAULT FALSE,
  total_estimated_cost_inr NUMERIC(8,2) NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (diet_plan_id, version_number)
);

DROP TRIGGER IF EXISTS trg_diet_versions_updated_at ON public.diet_plan_versions;
CREATE TRIGGER trg_diet_versions_updated_at BEFORE UPDATE ON public.diet_plan_versions FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 15. MEALS & 16. MEAL_FOOD_ITEMS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.meals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  diet_plan_version_id UUID NOT NULL REFERENCES public.diet_plan_versions(id) ON DELETE CASCADE,
  meal_category TEXT NOT NULL CHECK (meal_category IN (
    'EARLY_MORNING', 'BREAKFAST', 'MID_MORNING', 'LUNCH',
    'EVENING_SNACK', 'PRE_WORKOUT', 'POST_WORKOUT', 'DINNER', 'BEFORE_BED'
  )),
  meal_time TEXT NOT NULL DEFAULT '08:00',
  sort_order INTEGER NOT NULL DEFAULT 1,
  instructions TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_meals_version ON public.meals(diet_plan_version_id);
DROP TRIGGER IF EXISTS trg_meals_updated_at ON public.meals;
CREATE TRIGGER trg_meals_updated_at BEFORE UPDATE ON public.meals FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS public.meal_food_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  meal_id UUID NOT NULL REFERENCES public.meals(id) ON DELETE CASCADE,
  food_id UUID REFERENCES public.food_database(id) ON DELETE SET NULL,
  custom_food_name TEXT,
  quantity NUMERIC(6,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit TEXT NOT NULL DEFAULT 'serving',
  calories_kcal NUMERIC(7,2) NOT NULL DEFAULT 0,
  protein_g NUMERIC(6,2) NOT NULL DEFAULT 0,
  carbs_g NUMERIC(6,2) NOT NULL DEFAULT 0,
  fat_g NUMERIC(6,2) NOT NULL DEFAULT 0,
  estimated_cost_inr NUMERIC(7,2) NOT NULL DEFAULT 0,
  preparation_notes TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_meal_items_meal ON public.meal_food_items(meal_id);
DROP TRIGGER IF EXISTS trg_meal_items_updated_at ON public.meal_food_items;
CREATE TRIGGER trg_meal_items_updated_at BEFORE UPDATE ON public.meal_food_items FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 17. DIET_ADHERENCE_LOGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.diet_adherence_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  meal_id UUID REFERENCES public.meals(id) ON DELETE SET NULL,
  diet_plan_version_id UUID REFERENCES public.diet_plan_versions(id) ON DELETE SET NULL,
  log_date DATE NOT NULL DEFAULT CURRENT_DATE,
  meal_category TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('COMPLETED', 'MISSED', 'SUBSTITUTED')),
  substitution_notes TEXT DEFAULT '',
  water_intake_liters NUMERIC(4,2) DEFAULT 0,
  logged_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_diet_adherence_athlete_date ON public.diet_adherence_logs(athlete_id, log_date DESC);
DROP TRIGGER IF EXISTS trg_diet_adherence_updated_at ON public.diet_adherence_logs;
CREATE TRIGGER trg_diet_adherence_updated_at BEFORE UPDATE ON public.diet_adherence_logs FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 18. EXERCISES (Exercise Library)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  muscle_group TEXT NOT NULL CHECK (muscle_group IN ('CHEST', 'BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS', 'LEGS', 'CORE', 'CARDIO')),
  secondary_muscles TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  equipment TEXT NOT NULL DEFAULT 'DUMBBELL',
  difficulty_level TEXT NOT NULL DEFAULT 'INTERMEDIATE' CHECK (difficulty_level IN ('BEGINNER', 'INTERMEDIATE', 'ADVANCED')),
  instructions TEXT NOT NULL DEFAULT '',
  default_sets INTEGER NOT NULL DEFAULT 3,
  default_reps TEXT NOT NULL DEFAULT '8-12',
  default_rest_sec INTEGER NOT NULL DEFAULT 90,
  media_reference TEXT DEFAULT '',
  is_custom BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_exercises_muscle ON public.exercises(muscle_group);
DROP TRIGGER IF EXISTS trg_exercises_updated_at ON public.exercises;
CREATE TRIGGER trg_exercises_updated_at BEFORE UPDATE ON public.exercises FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 19. WORKOUT_PLANS & 20. WORKOUT_PLAN_VERSIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.workout_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  fitness_goal fitness_goal_type NOT NULL,
  training_experience TEXT NOT NULL DEFAULT 'INTERMEDIATE',
  training_days_per_week INTEGER NOT NULL DEFAULT 5 CHECK (training_days_per_week BETWEEN 1 AND 7),
  session_duration_min INTEGER NOT NULL DEFAULT 60,
  available_equipment TEXT[] NOT NULL DEFAULT ARRAY['BARBELL', 'DUMBBELL', 'CABLE', 'MACHINE', 'BODYWEIGHT'],
  status plan_status_type NOT NULL DEFAULT 'DRAFT',
  current_version_id UUID,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workout_plans_athlete ON public.workout_plans(athlete_id);
DROP TRIGGER IF EXISTS trg_workout_plans_updated_at ON public.workout_plans;
CREATE TRIGGER trg_workout_plans_updated_at BEFORE UPDATE ON public.workout_plans FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS public.workout_plan_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workout_plan_id UUID NOT NULL REFERENCES public.workout_plans(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL DEFAULT 1,
  training_split TEXT NOT NULL DEFAULT 'Push / Pull / Legs',
  notes TEXT DEFAULT '',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workout_plan_id, version_number)
);

DROP TRIGGER IF EXISTS trg_workout_versions_updated_at ON public.workout_plan_versions;
CREATE TRIGGER trg_workout_versions_updated_at BEFORE UPDATE ON public.workout_plan_versions FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 21. WORKOUT_DAYS & 22. WORKOUT_EXERCISE_ASSIGNMENTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.workout_days (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workout_plan_version_id UUID NOT NULL REFERENCES public.workout_plan_versions(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  day_name TEXT NOT NULL,
  training_title TEXT NOT NULL,
  target_muscle_groups TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  is_rest_day BOOLEAN NOT NULL DEFAULT FALSE,
  warmup_notes TEXT DEFAULT '5-10 min dynamic mobility & light cardio',
  cooldown_notes TEXT DEFAULT '5 min static stretching & controlled breathing',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workout_days_version ON public.workout_days(workout_plan_version_id);
DROP TRIGGER IF EXISTS trg_workout_days_updated_at ON public.workout_days;
CREATE TRIGGER trg_workout_days_updated_at BEFORE UPDATE ON public.workout_days FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS public.workout_exercise_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workout_day_id UUID NOT NULL REFERENCES public.workout_days(id) ON DELETE CASCADE,
  exercise_id UUID NOT NULL REFERENCES public.exercises(id) ON DELETE RESTRICT,
  sort_order INTEGER NOT NULL DEFAULT 1,
  sets INTEGER NOT NULL DEFAULT 3 CHECK (sets BETWEEN 1 AND 20),
  rep_range TEXT NOT NULL DEFAULT '8-12',
  suggested_load_kg NUMERIC(6,2),
  suggested_rpe NUMERIC(3,1),
  rest_seconds INTEGER NOT NULL DEFAULT 90,
  coaching_instructions TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workout_assign_day ON public.workout_exercise_assignments(workout_day_id);
DROP TRIGGER IF EXISTS trg_workout_assign_updated_at ON public.workout_exercise_assignments;
CREATE TRIGGER trg_workout_assign_updated_at BEFORE UPDATE ON public.workout_exercise_assignments FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 23. WORKOUT_SESSIONS, 24. WORKOUT_LOGS, 25. EXERCISE_PERFORMANCE_LOGS, 26. WORKOUT_COMPLETION_LOGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.workout_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  workout_day_id UUID REFERENCES public.workout_days(id) ON DELETE SET NULL,
  session_date DATE NOT NULL DEFAULT CURRENT_DATE,
  training_title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'MISSED', 'MODIFIED')),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workout_sessions_athlete_date ON public.workout_sessions(athlete_id, session_date DESC);
DROP TRIGGER IF EXISTS trg_workout_sessions_updated_at ON public.workout_sessions;
CREATE TRIGGER trg_workout_sessions_updated_at BEFORE UPDATE ON public.workout_sessions FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS public.workout_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workout_session_id UUID NOT NULL REFERENCES public.workout_sessions(id) ON DELETE CASCADE,
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  total_exercises INTEGER NOT NULL DEFAULT 0,
  completed_exercises INTEGER NOT NULL DEFAULT 0,
  completion_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  duration_minutes INTEGER DEFAULT 0,
  overall_rpe NUMERIC(3,1),
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_workout_logs_updated_at ON public.workout_logs;
CREATE TRIGGER trg_workout_logs_updated_at BEFORE UPDATE ON public.workout_logs FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS public.exercise_performance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workout_session_id UUID NOT NULL REFERENCES public.workout_sessions(id) ON DELETE CASCADE,
  assignment_id UUID REFERENCES public.workout_exercise_assignments(id) ON DELETE SET NULL,
  exercise_id UUID NOT NULL REFERENCES public.exercises(id) ON DELETE RESTRICT,
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  log_date DATE NOT NULL DEFAULT CURRENT_DATE,
  planned_sets INTEGER NOT NULL DEFAULT 3,
  completed_sets INTEGER NOT NULL DEFAULT 0,
  planned_reps TEXT NOT NULL DEFAULT '8-12',
  actual_reps TEXT DEFAULT '',
  weight_lifted_kg NUMERIC(6,2) DEFAULT 0,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_perf_logs_athlete_ex ON public.exercise_performance_logs(athlete_id, exercise_id, log_date DESC);
DROP TRIGGER IF EXISTS trg_perf_logs_updated_at ON public.exercise_performance_logs;
CREATE TRIGGER trg_perf_logs_updated_at BEFORE UPDATE ON public.exercise_performance_logs FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS public.workout_completion_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workout_session_id UUID NOT NULL REFERENCES public.workout_sessions(id) ON DELETE CASCADE,
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completion_pct NUMERIC(5,2) NOT NULL DEFAULT 100,
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_completion_logs_updated_at ON public.workout_completion_logs;
CREATE TRIGGER trg_completion_logs_updated_at BEFORE UPDATE ON public.workout_completion_logs FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 27. APPOINTMENTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  appointment_type TEXT NOT NULL CHECK (appointment_type IN ('WORKOUT', 'DIET_REVIEW', 'MEASUREMENT', 'DOCTOR', 'CLINICIAN_MEDICATION')),
  scheduled_at TIMESTAMPTZ NOT NULL,
  duration_min INTEGER NOT NULL DEFAULT 30,
  status TEXT NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'COMPLETED', 'CANCELLED', 'MISSED')),
  is_sensitive_medical BOOLEAN NOT NULL DEFAULT FALSE,
  public_summary TEXT DEFAULT 'Scheduled Check-in',
  private_notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_appointments_athlete_time ON public.appointments(athlete_id, scheduled_at);
DROP TRIGGER IF EXISTS trg_appointments_updated_at ON public.appointments;
CREATE TRIGGER trg_appointments_updated_at BEFORE UPDATE ON public.appointments FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 28. NOTIFICATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  athlete_id UUID REFERENCES public.athletes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'SYSTEM' CHECK (category IN ('WORKOUT', 'DIET', 'MEASUREMENT', 'APPOINTMENT', 'SYSTEM')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  is_sensitive BOOLEAN NOT NULL DEFAULT FALSE,
  scheduled_for TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON public.notifications(recipient_profile_id, is_read, created_at DESC);
DROP TRIGGER IF EXISTS trg_notifications_updated_at ON public.notifications;
CREATE TRIGGER trg_notifications_updated_at BEFORE UPDATE ON public.notifications FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 29. AUDIT_LOGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  resource_table TEXT NOT NULL,
  resource_id UUID,
  athlete_id UUID REFERENCES public.athletes(id) ON DELETE SET NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_athlete ON public.audit_logs(athlete_id);
