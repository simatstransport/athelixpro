-- ============================================================================
-- ATHLETIX PRO - Client Onboarding & Fitness Assessment (Migration 006)
-- ============================================================================

-- 1. Extend athletes table with 6-step onboarding & assessment fields
ALTER TABLE public.athletes
  ADD COLUMN IF NOT EXISTS location TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS target_weight_kg NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS hip_cm NUMERIC(5,1),
  ADD COLUMN IF NOT EXISTS target_timeline_weeks INTEGER DEFAULT 12,
  ADD COLUMN IF NOT EXISTS dietary_preference_detail TEXT NOT NULL DEFAULT 'NON_VEGETARIAN'
    CHECK (dietary_preference_detail IN ('VEGETARIAN', 'VEGETARIAN_EGGS', 'NON_VEGETARIAN', 'VEGAN')),
  ADD COLUMN IF NOT EXISTS preferred_cuisine TEXT NOT NULL DEFAULT 'South Indian / Tamil Nadu',
  ADD COLUMN IF NOT EXISTS south_indian_preference BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS food_dislikes TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS meal_frequency INTEGER NOT NULL DEFAULT 6,
  ADD COLUMN IF NOT EXISTS meal_timings TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS food_availability TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS cooking_facilities TEXT NOT NULL DEFAULT 'Full Home Kitchen',
  ADD COLUMN IF NOT EXISTS occupation TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS avg_sleep_hours NUMERIC(3,1) DEFAULT 7.5,
  ADD COLUMN IF NOT EXISTS preferred_workout_time TEXT NOT NULL DEFAULT 'Morning',
  ADD COLUMN IF NOT EXISTS workout_location TEXT NOT NULL DEFAULT 'GYM'
    CHECK (workout_location IN ('GYM', 'HOME', 'BOTH')),
  ADD COLUMN IF NOT EXISTS health_conditions TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS onboarding_status TEXT NOT NULL DEFAULT 'NOT_STARTED'
    CHECK (onboarding_status IN ('NOT_STARTED', 'SKIPPED', 'IN_PROGRESS', 'COMPLETED')),
  ADD COLUMN IF NOT EXISTS onboarding_step INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS onboarding_completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS assessment_status TEXT NOT NULL DEFAULT 'PENDING_REVIEW'
    CHECK (assessment_status IN ('PENDING_REVIEW', 'APPROVED', 'UPDATE_REQUESTED')),
  ADD COLUMN IF NOT EXISTS assessment_approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assessment_approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS admin_update_request_notes TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS computed_bmi NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS computed_bmr NUMERIC(7,2),
  ADD COLUMN IF NOT EXISTS computed_tdee NUMERIC(7,2),
  ADD COLUMN IF NOT EXISTS computed_calories NUMERIC(7,2),
  ADD COLUMN IF NOT EXISTS computed_protein_g NUMERIC(6,2),
  ADD COLUMN IF NOT EXISTS computed_carbs_g NUMERIC(6,2),
  ADD COLUMN IF NOT EXISTS computed_fat_g NUMERIC(6,2);

-- Allow athletes to update their own permitted profile/onboarding fields
DROP POLICY IF EXISTS "Athletes can update own profile fields" ON public.athletes;
CREATE POLICY "Athletes can update own profile fields" ON public.athletes
  FOR UPDATE USING (profile_id = auth.uid())
  WITH CHECK (profile_id = auth.uid());

-- 2. Profile Update History Table
CREATE TABLE IF NOT EXISTS public.athlete_profile_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  change_source TEXT NOT NULL DEFAULT 'CLIENT_ONBOARDING',
  changed_fields JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_athlete_profile_history_athlete
  ON public.athlete_profile_history(athlete_id, created_at DESC);

ALTER TABLE public.athlete_profile_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "View athlete profile history" ON public.athlete_profile_history;
CREATE POLICY "View athlete profile history" ON public.athlete_profile_history
  FOR SELECT USING (
    public.is_super_admin()
    OR public.is_assigned_coach(athlete_id)
    OR public.is_own_athlete(athlete_id)
  );

DROP POLICY IF EXISTS "Insert athlete profile history" ON public.athlete_profile_history;
CREATE POLICY "Insert athlete profile history" ON public.athlete_profile_history
  FOR INSERT WITH CHECK (
    public.is_super_admin()
    OR public.is_assigned_coach(athlete_id)
    OR public.is_own_athlete(athlete_id)
  );
