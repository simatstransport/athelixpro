-- ============================================================================
-- ATHLETIX PRO - Gemini AI Diet Assistant (Migration 005)
-- ============================================================================

-- 1. AI CHATBOT SETTINGS
CREATE TABLE IF NOT EXISTS public.ai_chatbot_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  daily_message_limit INTEGER NOT NULL DEFAULT 500 CHECK (daily_message_limit BETWEEN 1 AND 5000),
  response_style_notes TEXT NOT NULL DEFAULT 'Friendly, simple, educational, Tamil Nadu budget-focused.',
  model_name TEXT NOT NULL DEFAULT 'gemini-3.5-flash-lite',
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed default settings row if empty
INSERT INTO public.ai_chatbot_settings (is_enabled, daily_message_limit, model_name)
SELECT TRUE, 500, 'gemini-3.5-flash-lite'
WHERE NOT EXISTS (SELECT 1 FROM public.ai_chatbot_settings);

-- 2. AI DIET CONVERSATIONS
CREATE TABLE IF NOT EXISTS public.ai_diet_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Diet Assistant Chat',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_conv_athlete
  ON public.ai_diet_conversations(athlete_id, updated_at DESC);

DROP TRIGGER IF EXISTS trg_ai_conv_updated_at ON public.ai_diet_conversations;
CREATE TRIGGER trg_ai_conv_updated_at
  BEFORE UPDATE ON public.ai_diet_conversations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3. AI DIET MESSAGES
CREATE TABLE IF NOT EXISTS public.ai_diet_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.ai_diet_conversations(id) ON DELETE CASCADE,
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  sender TEXT NOT NULL CHECK (sender IN ('USER', 'ASSISTANT')),
  message_text TEXT NOT NULL,
  is_error BOOLEAN NOT NULL DEFAULT FALSE,
  error_message TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_msg_conv_time
  ON public.ai_diet_messages(conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_ai_msg_athlete_time
  ON public.ai_diet_messages(athlete_id, created_at DESC);

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
ALTER TABLE public.ai_chatbot_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_diet_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_diet_messages ENABLE ROW LEVEL SECURITY;

-- Settings: readable by authenticated users, writable by SUPER_ADMIN and COACH
DROP POLICY IF EXISTS "Authenticated read ai settings" ON public.ai_chatbot_settings;
CREATE POLICY "Authenticated read ai settings" ON public.ai_chatbot_settings
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Admins and coaches manage ai settings" ON public.ai_chatbot_settings;
CREATE POLICY "Admins and coaches manage ai settings" ON public.ai_chatbot_settings
  FOR ALL USING (public.is_super_admin() OR public.is_coach());

-- Conversations: strict athlete isolation + assigned coach / super admin
DROP POLICY IF EXISTS "View own or coached ai conversations" ON public.ai_diet_conversations;
CREATE POLICY "View own or coached ai conversations" ON public.ai_diet_conversations
  FOR SELECT USING (
    public.is_super_admin()
    OR public.is_assigned_coach(athlete_id)
    OR public.is_own_athlete(athlete_id)
  );

DROP POLICY IF EXISTS "Insert own ai conversations" ON public.ai_diet_conversations;
CREATE POLICY "Insert own ai conversations" ON public.ai_diet_conversations
  FOR INSERT WITH CHECK (
    public.is_super_admin()
    OR public.is_own_athlete(athlete_id)
  );

DROP POLICY IF EXISTS "Update own ai conversations" ON public.ai_diet_conversations;
CREATE POLICY "Update own ai conversations" ON public.ai_diet_conversations
  FOR UPDATE USING (
    public.is_super_admin()
    OR public.is_own_athlete(athlete_id)
  );

-- Messages: strict athlete isolation + assigned coach / super admin
DROP POLICY IF EXISTS "View own or coached ai messages" ON public.ai_diet_messages;
CREATE POLICY "View own or coached ai messages" ON public.ai_diet_messages
  FOR SELECT USING (
    public.is_super_admin()
    OR public.is_assigned_coach(athlete_id)
    OR public.is_own_athlete(athlete_id)
  );

DROP POLICY IF EXISTS "Insert own ai messages" ON public.ai_diet_messages;
CREATE POLICY "Insert own ai messages" ON public.ai_diet_messages
  FOR INSERT WITH CHECK (
    public.is_super_admin()
    OR public.is_own_athlete(athlete_id)
  );
