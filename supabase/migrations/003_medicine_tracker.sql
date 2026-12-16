-- ============================================================================
-- ATHLETIX PRO - Medicine Taken Tracker & Weekly Reports (Migration 003)
-- ============================================================================

-- 1. MEDICINE_INTAKE_LOGS
CREATE TABLE IF NOT EXISTS public.medicine_intake_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  intake_date DATE NOT NULL,
  intake_time TIME NOT NULL DEFAULT CURRENT_TIME,
  status TEXT NOT NULL CHECK (status IN ('TAKEN', 'MISSED', 'PENDING')),
  notes TEXT NOT NULL DEFAULT '',
  admin_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (athlete_id, intake_date)
);

CREATE INDEX IF NOT EXISTS idx_medicine_intake_athlete_date
  ON public.medicine_intake_logs(athlete_id, intake_date DESC);

DROP TRIGGER IF EXISTS trg_medicine_intake_updated_at ON public.medicine_intake_logs;
CREATE TRIGGER trg_medicine_intake_updated_at
  BEFORE UPDATE ON public.medicine_intake_logs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 2. MEDICINE_WEEKLY_REPORTS (Versioned Monday-to-Sunday Reports)
CREATE TABLE IF NOT EXISTS public.medicine_weekly_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  week_start_date DATE NOT NULL,
  week_end_date DATE NOT NULL,
  version_number INTEGER NOT NULL DEFAULT 1,
  is_latest BOOLEAN NOT NULL DEFAULT TRUE,
  total_intake_days INTEGER NOT NULL DEFAULT 0,
  taken_count INTEGER NOT NULL DEFAULT 0,
  missed_count INTEGER NOT NULL DEFAULT 0,
  pending_count INTEGER NOT NULL DEFAULT 0,
  adherence_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  daily_history JSONB NOT NULL DEFAULT '[]'::JSONB,
  admin_remarks TEXT NOT NULL DEFAULT '',
  generated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_auto_generated BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (athlete_id, week_start_date, version_number)
);

CREATE INDEX IF NOT EXISTS idx_medicine_reports_athlete_week
  ON public.medicine_weekly_reports(athlete_id, week_start_date DESC);

-- ============================================================================
-- ROW LEVEL SECURITY (Strictly Admin / Coach / Healthcare Pro; NO ATHLETE ACCESS)
-- ============================================================================
ALTER TABLE public.medicine_intake_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medicine_weekly_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins and coaches view medicine intake logs" ON public.medicine_intake_logs;
CREATE POLICY "Admins and coaches view medicine intake logs" ON public.medicine_intake_logs
  FOR SELECT USING (
    NOT (public.current_user_role() = 'ATHLETE')
    AND (
      public.is_super_admin()
      OR public.is_assigned_coach(athlete_id)
      OR public.is_healthcare_professional()
    )
  );

DROP POLICY IF EXISTS "Admins and coaches manage medicine intake logs" ON public.medicine_intake_logs;
CREATE POLICY "Admins and coaches manage medicine intake logs" ON public.medicine_intake_logs
  FOR ALL USING (
    NOT (public.current_user_role() = 'ATHLETE')
    AND (
      public.is_super_admin()
      OR public.is_assigned_coach(athlete_id)
      OR public.is_healthcare_professional()
    )
  );

DROP POLICY IF EXISTS "Admins and coaches view medicine weekly reports" ON public.medicine_weekly_reports;
CREATE POLICY "Admins and coaches view medicine weekly reports" ON public.medicine_weekly_reports
  FOR SELECT USING (
    NOT (public.current_user_role() = 'ATHLETE')
    AND (
      public.is_super_admin()
      OR public.is_assigned_coach(athlete_id)
      OR public.is_healthcare_professional()
    )
  );

DROP POLICY IF EXISTS "Admins and coaches manage medicine weekly reports" ON public.medicine_weekly_reports;
CREATE POLICY "Admins and coaches manage medicine weekly reports" ON public.medicine_weekly_reports
  FOR ALL USING (
    NOT (public.current_user_role() = 'ATHLETE')
    AND (
      public.is_super_admin()
      OR public.is_assigned_coach(athlete_id)
      OR public.is_healthcare_professional()
    )
  );
