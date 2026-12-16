-- ============================================================================
-- ATHLETIX PRO - Row Level Security & Storage Policies (Migration 002)
-- ============================================================================

-- ============================================================================
-- SECURITY DEFINER HELPER FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS user_role AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND is_active = TRUE;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN AS $$
  SELECT COALESCE(public.current_user_role() = 'SUPER_ADMIN', FALSE);
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_coach()
RETURNS BOOLEAN AS $$
  SELECT COALESCE(public.current_user_role() = 'COACH', FALSE);
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_healthcare_professional()
RETURNS BOOLEAN AS $$
  SELECT COALESCE(public.current_user_role() = 'AUTHORIZED_HEALTHCARE_PROFESSIONAL', FALSE);
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_own_athlete(p_athlete_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.athletes a
    WHERE a.id = p_athlete_id AND a.profile_id = auth.uid()
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_assigned_coach(p_athlete_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.coach_athlete_relationships car
    WHERE car.athlete_id = p_athlete_id AND car.coach_id = auth.uid()
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.has_medical_access(p_athlete_id UUID)
RETURNS BOOLEAN AS $$
  SELECT (
    public.is_super_admin()
    OR (
      public.is_healthcare_professional()
      AND EXISTS (
        SELECT 1 FROM public.athlete_consents ac
        WHERE ac.athlete_id = p_athlete_id
          AND ac.consent_type = 'MEDICAL_RECORDS'
          AND ac.granted = TRUE
          AND ac.revoked_at IS NULL
      )
    )
    OR (
      public.is_coach()
      AND EXISTS (
        SELECT 1 FROM public.coach_athlete_relationships car
        WHERE car.athlete_id = p_athlete_id
          AND car.coach_id = auth.uid()
          AND car.medical_access_granted = TRUE
      )
      AND EXISTS (
        SELECT 1 FROM public.athlete_consents ac
        WHERE ac.athlete_id = p_athlete_id
          AND ac.consent_type = 'MEDICAL_RECORDS'
          AND ac.granted = TRUE
          AND ac.revoked_at IS NULL
      )
    )
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- Prevent non-super-admins from changing their own role or active status
CREATE OR REPLACE FUNCTION public.protect_profile_role()
RETURNS TRIGGER AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active) THEN
    IF auth.uid() IS NOT NULL AND NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Forbidden: Only SUPER_ADMIN can modify user roles or activation status.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_protect_profile_role ON public.profiles;
CREATE TRIGGER trg_protect_profile_role
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_role();

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.athletes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_athlete_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.athlete_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_professionals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medication_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medication_administration_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.body_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progress_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_database ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_nutrition ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diet_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diet_plan_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_food_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diet_adherence_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_plan_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_exercise_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercise_performance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_completion_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 1. PROFILES POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.is_super_admin() OR public.is_coach());

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (id = auth.uid() OR public.is_super_admin());

-- ============================================================================
-- 2. ATHLETES POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Athletes select policy" ON public.athletes;
CREATE POLICY "Athletes select policy" ON public.athletes
  FOR SELECT USING (
    public.is_super_admin()
    OR public.is_assigned_coach(id)
    OR profile_id = auth.uid()
    OR (public.is_healthcare_professional() AND public.has_medical_access(id))
  );

DROP POLICY IF EXISTS "Coaches and admins can insert athletes" ON public.athletes;
CREATE POLICY "Coaches and admins can insert athletes" ON public.athletes
  FOR INSERT WITH CHECK (public.is_super_admin() OR public.is_coach());

DROP POLICY IF EXISTS "Coaches and admins can update assigned athletes" ON public.athletes;
CREATE POLICY "Coaches and admins can update assigned athletes" ON public.athletes
  FOR UPDATE USING (
    public.is_super_admin() OR public.is_assigned_coach(id)
  );

DROP POLICY IF EXISTS "Super admin can delete athletes" ON public.athletes;
CREATE POLICY "Super admin can delete athletes" ON public.athletes
  FOR DELETE USING (public.is_super_admin());

-- ============================================================================
-- 3. COACH_ATHLETE_RELATIONSHIPS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "View coach relationships" ON public.coach_athlete_relationships;
CREATE POLICY "View coach relationships" ON public.coach_athlete_relationships
  FOR SELECT USING (
    public.is_super_admin() OR coach_id = auth.uid() OR public.is_own_athlete(athlete_id)
  );

DROP POLICY IF EXISTS "Manage coach relationships" ON public.coach_athlete_relationships;
CREATE POLICY "Manage coach relationships" ON public.coach_athlete_relationships
  FOR ALL USING (public.is_super_admin() OR (public.is_coach() AND coach_id = auth.uid()));

-- ============================================================================
-- 4. ATHLETE_CONSENTS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "View athlete consents" ON public.athlete_consents;
CREATE POLICY "View athlete consents" ON public.athlete_consents
  FOR SELECT USING (
    public.is_super_admin()
    OR public.is_assigned_coach(athlete_id)
    OR public.is_own_athlete(athlete_id)
    OR public.is_healthcare_professional()
  );

DROP POLICY IF EXISTS "Manage athlete consents" ON public.athlete_consents;
CREATE POLICY "Manage athlete consents" ON public.athlete_consents
  FOR ALL USING (
    public.is_super_admin()
    OR public.is_assigned_coach(athlete_id)
    OR public.is_own_athlete(athlete_id)
  );

-- ============================================================================
-- 5. MEDICAL_PROFESSIONALS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "View medical professionals" ON public.medical_professionals;
CREATE POLICY "View medical professionals" ON public.medical_professionals
  FOR SELECT USING (
    public.is_super_admin() OR profile_id = auth.uid() OR public.is_coach()
  );

DROP POLICY IF EXISTS "Manage medical professionals" ON public.medical_professionals;
CREATE POLICY "Manage medical professionals" ON public.medical_professionals
  FOR ALL USING (public.is_super_admin());

-- ============================================================================
-- 6, 7, 8. RESTRICTED MEDICAL TABLES (ZERO ACCESS FOR ORDINARY ATHLETES)
-- ============================================================================
-- Prescriptions
DROP POLICY IF EXISTS "Restricted prescriptions select" ON public.prescriptions;
CREATE POLICY "Restricted prescriptions select" ON public.prescriptions
  FOR SELECT USING (
    NOT (public.current_user_role() = 'ATHLETE')
    AND public.has_medical_access(athlete_id)
  );

DROP POLICY IF EXISTS "Restricted prescriptions write" ON public.prescriptions;
CREATE POLICY "Restricted prescriptions write" ON public.prescriptions
  FOR ALL USING (
    NOT (public.current_user_role() = 'ATHLETE')
    AND (public.is_super_admin() OR public.is_healthcare_professional())
  );

-- Medication Records
DROP POLICY IF EXISTS "Restricted medication records select" ON public.medication_records;
CREATE POLICY "Restricted medication records select" ON public.medication_records
  FOR SELECT USING (
    NOT (public.current_user_role() = 'ATHLETE')
    AND public.has_medical_access(athlete_id)
  );

DROP POLICY IF EXISTS "Restricted medication records write" ON public.medication_records;
CREATE POLICY "Restricted medication records write" ON public.medication_records
  FOR ALL USING (
    NOT (public.current_user_role() = 'ATHLETE')
    AND (public.is_super_admin() OR public.is_healthcare_professional())
  );

-- Medication Administration Logs
DROP POLICY IF EXISTS "Restricted med admin logs select" ON public.medication_administration_logs;
CREATE POLICY "Restricted med admin logs select" ON public.medication_administration_logs
  FOR SELECT USING (
    NOT (public.current_user_role() = 'ATHLETE')
    AND public.has_medical_access(athlete_id)
  );

DROP POLICY IF EXISTS "Restricted med admin logs write" ON public.medication_administration_logs;
CREATE POLICY "Restricted med admin logs write" ON public.medication_administration_logs
  FOR ALL USING (
    NOT (public.current_user_role() = 'ATHLETE')
    AND (public.is_super_admin() OR public.is_healthcare_professional())
  );

-- ============================================================================
-- 9 & 10. BODY MEASUREMENTS & PROGRESS PHOTOS
-- ============================================================================
DROP POLICY IF EXISTS "View body measurements" ON public.body_measurements;
CREATE POLICY "View body measurements" ON public.body_measurements
  FOR SELECT USING (
    public.is_super_admin() OR public.is_assigned_coach(athlete_id) OR public.is_own_athlete(athlete_id)
  );

DROP POLICY IF EXISTS "Insert body measurements" ON public.body_measurements;
CREATE POLICY "Insert body measurements" ON public.body_measurements
  FOR INSERT WITH CHECK (
    public.is_super_admin() OR public.is_assigned_coach(athlete_id) OR public.is_own_athlete(athlete_id)
  );

-- Measurements are append-only for athletes; coaches/admins can correct if needed
DROP POLICY IF EXISTS "Update body measurements admin coach" ON public.body_measurements;
CREATE POLICY "Update body measurements admin coach" ON public.body_measurements
  FOR UPDATE USING (public.is_super_admin() OR public.is_assigned_coach(athlete_id));

DROP POLICY IF EXISTS "View progress photos" ON public.progress_photos;
CREATE POLICY "View progress photos" ON public.progress_photos
  FOR SELECT USING (
    public.is_super_admin() OR public.is_assigned_coach(athlete_id) OR public.is_own_athlete(athlete_id)
  );

DROP POLICY IF EXISTS "Insert progress photos" ON public.progress_photos;
CREATE POLICY "Insert progress photos" ON public.progress_photos
  FOR INSERT WITH CHECK (
    public.is_super_admin() OR public.is_assigned_coach(athlete_id) OR public.is_own_athlete(athlete_id)
  );

-- ============================================================================
-- 11 & 12. FOOD DATABASE & NUTRITION (Readable by all authenticated users)
-- ============================================================================
DROP POLICY IF EXISTS "Authenticated read food database" ON public.food_database;
CREATE POLICY "Authenticated read food database" ON public.food_database
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Coaches and admins manage food database" ON public.food_database;
CREATE POLICY "Coaches and admins manage food database" ON public.food_database
  FOR ALL USING (public.is_super_admin() OR public.is_coach());

DROP POLICY IF EXISTS "Authenticated read food nutrition" ON public.food_nutrition;
CREATE POLICY "Authenticated read food nutrition" ON public.food_nutrition
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Coaches and admins manage food nutrition" ON public.food_nutrition;
CREATE POLICY "Coaches and admins manage food nutrition" ON public.food_nutrition
  FOR ALL USING (public.is_super_admin() OR public.is_coach());

-- ============================================================================
-- 13, 14, 15, 16, 17. DIET PLANS, VERSIONS, MEALS, ITEMS, ADHERENCE
-- ============================================================================
DROP POLICY IF EXISTS "View diet plans" ON public.diet_plans;
CREATE POLICY "View diet plans" ON public.diet_plans
  FOR SELECT USING (
    public.is_super_admin()
    OR public.is_assigned_coach(athlete_id)
    OR (public.is_own_athlete(athlete_id) AND status = 'APPROVED')
  );

DROP POLICY IF EXISTS "Coaches and admins manage diet plans" ON public.diet_plans;
CREATE POLICY "Coaches and admins manage diet plans" ON public.diet_plans
  FOR ALL USING (public.is_super_admin() OR public.is_assigned_coach(athlete_id));

DROP POLICY IF EXISTS "View diet plan versions" ON public.diet_plan_versions;
CREATE POLICY "View diet plan versions" ON public.diet_plan_versions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.diet_plans dp
      WHERE dp.id = diet_plan_id
        AND (
          public.is_super_admin()
          OR public.is_assigned_coach(dp.athlete_id)
          OR (public.is_own_athlete(dp.athlete_id) AND dp.status = 'APPROVED')
        )
    )
  );

DROP POLICY IF EXISTS "Manage diet plan versions" ON public.diet_plan_versions;
CREATE POLICY "Manage diet plan versions" ON public.diet_plan_versions
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.diet_plans dp
      WHERE dp.id = diet_plan_id
        AND (public.is_super_admin() OR public.is_assigned_coach(dp.athlete_id))
    )
  );

DROP POLICY IF EXISTS "View meals" ON public.meals;
CREATE POLICY "View meals" ON public.meals
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.diet_plan_versions dv
      JOIN public.diet_plans dp ON dp.id = dv.diet_plan_id
      WHERE dv.id = diet_plan_version_id
        AND (
          public.is_super_admin()
          OR public.is_assigned_coach(dp.athlete_id)
          OR (public.is_own_athlete(dp.athlete_id) AND dp.status = 'APPROVED')
        )
    )
  );

DROP POLICY IF EXISTS "Manage meals" ON public.meals;
CREATE POLICY "Manage meals" ON public.meals
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.diet_plan_versions dv
      JOIN public.diet_plans dp ON dp.id = dv.diet_plan_id
      WHERE dv.id = diet_plan_version_id
        AND (public.is_super_admin() OR public.is_assigned_coach(dp.athlete_id))
    )
  );

DROP POLICY IF EXISTS "View meal food items" ON public.meal_food_items;
CREATE POLICY "View meal food items" ON public.meal_food_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.meals m
      JOIN public.diet_plan_versions dv ON dv.id = m.diet_plan_version_id
      JOIN public.diet_plans dp ON dp.id = dv.diet_plan_id
      WHERE m.id = meal_id
        AND (
          public.is_super_admin()
          OR public.is_assigned_coach(dp.athlete_id)
          OR (public.is_own_athlete(dp.athlete_id) AND dp.status = 'APPROVED')
        )
    )
  );

DROP POLICY IF EXISTS "Manage meal food items" ON public.meal_food_items;
CREATE POLICY "Manage meal food items" ON public.meal_food_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.meals m
      JOIN public.diet_plan_versions dv ON dv.id = m.diet_plan_version_id
      JOIN public.diet_plans dp ON dp.id = dv.diet_plan_id
      WHERE m.id = meal_id
        AND (public.is_super_admin() OR public.is_assigned_coach(dp.athlete_id))
    )
  );

DROP POLICY IF EXISTS "View diet adherence" ON public.diet_adherence_logs;
CREATE POLICY "View diet adherence" ON public.diet_adherence_logs
  FOR SELECT USING (
    public.is_super_admin() OR public.is_assigned_coach(athlete_id) OR public.is_own_athlete(athlete_id)
  );

DROP POLICY IF EXISTS "Log diet adherence" ON public.diet_adherence_logs;
CREATE POLICY "Log diet adherence" ON public.diet_adherence_logs
  FOR INSERT WITH CHECK (
    public.is_super_admin() OR public.is_assigned_coach(athlete_id) OR public.is_own_athlete(athlete_id)
  );

DROP POLICY IF EXISTS "Update diet adherence" ON public.diet_adherence_logs;
CREATE POLICY "Update diet adherence" ON public.diet_adherence_logs
  FOR UPDATE USING (
    public.is_super_admin() OR public.is_assigned_coach(athlete_id) OR public.is_own_athlete(athlete_id)
  );

-- ============================================================================
-- 18-26. EXERCISES, WORKOUT PLANS, DAYS, ASSIGNMENTS, SESSIONS, LOGS
-- ============================================================================
DROP POLICY IF EXISTS "Authenticated read exercises" ON public.exercises;
CREATE POLICY "Authenticated read exercises" ON public.exercises
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Coaches and admins manage exercises" ON public.exercises;
CREATE POLICY "Coaches and admins manage exercises" ON public.exercises
  FOR ALL USING (public.is_super_admin() OR public.is_coach());

DROP POLICY IF EXISTS "View workout plans" ON public.workout_plans;
CREATE POLICY "View workout plans" ON public.workout_plans
  FOR SELECT USING (
    public.is_super_admin()
    OR public.is_assigned_coach(athlete_id)
    OR (public.is_own_athlete(athlete_id) AND status = 'APPROVED')
  );

DROP POLICY IF EXISTS "Manage workout plans" ON public.workout_plans;
CREATE POLICY "Manage workout plans" ON public.workout_plans
  FOR ALL USING (public.is_super_admin() OR public.is_assigned_coach(athlete_id));

DROP POLICY IF EXISTS "View workout plan versions" ON public.workout_plan_versions;
CREATE POLICY "View workout plan versions" ON public.workout_plan_versions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.workout_plans wp
      WHERE wp.id = workout_plan_id
        AND (
          public.is_super_admin()
          OR public.is_assigned_coach(wp.athlete_id)
          OR (public.is_own_athlete(wp.athlete_id) AND wp.status = 'APPROVED')
        )
    )
  );

DROP POLICY IF EXISTS "Manage workout plan versions" ON public.workout_plan_versions;
CREATE POLICY "Manage workout plan versions" ON public.workout_plan_versions
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.workout_plans wp
      WHERE wp.id = workout_plan_id
        AND (public.is_super_admin() OR public.is_assigned_coach(wp.athlete_id))
    )
  );

DROP POLICY IF EXISTS "View workout days" ON public.workout_days;
CREATE POLICY "View workout days" ON public.workout_days
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.workout_plan_versions wv
      JOIN public.workout_plans wp ON wp.id = wv.workout_plan_id
      WHERE wv.id = workout_plan_version_id
        AND (
          public.is_super_admin()
          OR public.is_assigned_coach(wp.athlete_id)
          OR (public.is_own_athlete(wp.athlete_id) AND wp.status = 'APPROVED')
        )
    )
  );

DROP POLICY IF EXISTS "Manage workout days" ON public.workout_days;
CREATE POLICY "Manage workout days" ON public.workout_days
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.workout_plan_versions wv
      JOIN public.workout_plans wp ON wp.id = wv.workout_plan_id
      WHERE wv.id = workout_plan_version_id
        AND (public.is_super_admin() OR public.is_assigned_coach(wp.athlete_id))
    )
  );

DROP POLICY IF EXISTS "View workout exercise assignments" ON public.workout_exercise_assignments;
CREATE POLICY "View workout exercise assignments" ON public.workout_exercise_assignments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.workout_days wd
      JOIN public.workout_plan_versions wv ON wv.id = wd.workout_plan_version_id
      JOIN public.workout_plans wp ON wp.id = wv.workout_plan_id
      WHERE wd.id = workout_day_id
        AND (
          public.is_super_admin()
          OR public.is_assigned_coach(wp.athlete_id)
          OR (public.is_own_athlete(wp.athlete_id) AND wp.status = 'APPROVED')
        )
    )
  );

DROP POLICY IF EXISTS "Manage workout exercise assignments" ON public.workout_exercise_assignments;
CREATE POLICY "Manage workout exercise assignments" ON public.workout_exercise_assignments
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.workout_days wd
      JOIN public.workout_plan_versions wv ON wv.id = wd.workout_plan_version_id
      JOIN public.workout_plans wp ON wp.id = wv.workout_plan_id
      WHERE wd.id = workout_day_id
        AND (public.is_super_admin() OR public.is_assigned_coach(wp.athlete_id))
    )
  );

DROP POLICY IF EXISTS "View workout sessions" ON public.workout_sessions;
CREATE POLICY "View workout sessions" ON public.workout_sessions
  FOR SELECT USING (
    public.is_super_admin() OR public.is_assigned_coach(athlete_id) OR public.is_own_athlete(athlete_id)
  );

DROP POLICY IF EXISTS "Insert and update workout sessions" ON public.workout_sessions;
CREATE POLICY "Insert and update workout sessions" ON public.workout_sessions
  FOR ALL USING (
    public.is_super_admin() OR public.is_assigned_coach(athlete_id) OR public.is_own_athlete(athlete_id)
  );

DROP POLICY IF EXISTS "Manage workout logs" ON public.workout_logs;
CREATE POLICY "Manage workout logs" ON public.workout_logs
  FOR ALL USING (
    public.is_super_admin() OR public.is_assigned_coach(athlete_id) OR public.is_own_athlete(athlete_id)
  );

DROP POLICY IF EXISTS "Manage exercise performance logs" ON public.exercise_performance_logs;
CREATE POLICY "Manage exercise performance logs" ON public.exercise_performance_logs
  FOR ALL USING (
    public.is_super_admin() OR public.is_assigned_coach(athlete_id) OR public.is_own_athlete(athlete_id)
  );

DROP POLICY IF EXISTS "Manage workout completion logs" ON public.workout_completion_logs;
CREATE POLICY "Manage workout completion logs" ON public.workout_completion_logs
  FOR ALL USING (
    public.is_super_admin() OR public.is_assigned_coach(athlete_id) OR public.is_own_athlete(athlete_id)
  );

-- ============================================================================
-- 27. APPOINTMENTS (Hide sensitive medical appointments from ordinary athletes)
-- ============================================================================
DROP POLICY IF EXISTS "View appointments" ON public.appointments;
CREATE POLICY "View appointments" ON public.appointments
  FOR SELECT USING (
    public.is_super_admin()
    OR (public.is_assigned_coach(athlete_id) AND (NOT is_sensitive_medical OR public.has_medical_access(athlete_id)))
    OR (public.is_healthcare_professional() AND public.has_medical_access(athlete_id))
    OR (public.is_own_athlete(athlete_id) AND is_sensitive_medical = FALSE AND appointment_type <> 'CLINICIAN_MEDICATION')
  );

DROP POLICY IF EXISTS "Manage appointments" ON public.appointments;
CREATE POLICY "Manage appointments" ON public.appointments
  FOR ALL USING (
    public.is_super_admin()
    OR public.is_assigned_coach(athlete_id)
    OR public.is_healthcare_professional()
  );

-- ============================================================================
-- 28. NOTIFICATIONS
-- ============================================================================
DROP POLICY IF EXISTS "View own notifications" ON public.notifications;
CREATE POLICY "View own notifications" ON public.notifications
  FOR SELECT USING (
    recipient_profile_id = auth.uid() OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "Update own notifications" ON public.notifications;
CREATE POLICY "Update own notifications" ON public.notifications
  FOR UPDATE USING (recipient_profile_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "Insert notifications" ON public.notifications;
CREATE POLICY "Insert notifications" ON public.notifications
  FOR INSERT WITH CHECK (
    public.is_super_admin() OR public.is_coach() OR public.is_healthcare_professional()
  );

-- ============================================================================
-- 29. AUDIT_LOGS (Super Admin only select; authenticated insert via server)
-- ============================================================================
DROP POLICY IF EXISTS "Super admin view audit logs" ON public.audit_logs;
CREATE POLICY "Super admin view audit logs" ON public.audit_logs
  FOR SELECT USING (public.is_super_admin());

DROP POLICY IF EXISTS "Authenticated insert audit logs" ON public.audit_logs;
CREATE POLICY "Authenticated insert audit logs" ON public.audit_logs
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- ============================================================================
-- STORAGE BUCKETS (Private by default)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('profile-photos', 'profile-photos', false),
  ('progress-photos', 'progress-photos', false),
  ('prescriptions', 'prescriptions', false),
  ('reports', 'reports', false)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: Prescriptions strictly restricted from ATHLETE role
DROP POLICY IF EXISTS "Restricted prescriptions storage read" ON storage.objects;
CREATE POLICY "Restricted prescriptions storage read" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'prescriptions'
    AND NOT (public.current_user_role() = 'ATHLETE')
    AND (public.is_super_admin() OR public.is_healthcare_professional())
  );

DROP POLICY IF EXISTS "Restricted prescriptions storage write" ON storage.objects;
CREATE POLICY "Restricted prescriptions storage write" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'prescriptions'
    AND NOT (public.current_user_role() = 'ATHLETE')
    AND (public.is_super_admin() OR public.is_healthcare_professional())
  );

-- Storage RLS: Progress & Profile Photos & Reports (Authenticated + role/ownership checked via signed URLs)
DROP POLICY IF EXISTS "Coach and admin storage access" ON storage.objects;
CREATE POLICY "Coach and admin storage access" ON storage.objects
  FOR ALL USING (
    bucket_id IN ('profile-photos', 'progress-photos', 'reports')
    AND (public.is_super_admin() OR public.is_coach() OR auth.uid()::text = (storage.foldername(name))[1])
  );
