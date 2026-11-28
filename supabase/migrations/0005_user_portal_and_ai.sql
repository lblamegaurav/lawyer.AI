-- ============================================================================
-- LexVerify: Migration 0005 — Client User Portal, Intake Q&A & Ask AI
-- Additive migration (preserves all 0001-0004 tables and security policies)
-- ============================================================================

-- 1. Store guided intake Q&A directly on cases_showcase
ALTER TABLE public.cases_showcase
  ADD COLUMN IF NOT EXISTS intake_answers JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Allow client-created documents & workspaces prior to counsel assignment if pool-routed
ALTER TABLE public.case_documents
  ALTER COLUMN lawyer_profile_id DROP NOT NULL;
ALTER TABLE public.case_workspaces
  ALTER COLUMN lawyer_profile_id DROP NOT NULL;

-- 2. Allow authenticated Client Users to read/create ONLY their own cases & uploads
DROP POLICY IF EXISTS cases_showcase_client_select_own ON public.cases_showcase;
CREATE POLICY cases_showcase_client_select_own
  ON public.cases_showcase
  FOR SELECT
  TO authenticated
  USING (client_user_id = auth.uid());

DROP POLICY IF EXISTS cases_showcase_client_insert_own ON public.cases_showcase;
CREATE POLICY cases_showcase_client_insert_own
  ON public.cases_showcase
  FOR INSERT
  TO authenticated
  WITH CHECK (client_user_id = auth.uid());

DROP POLICY IF EXISTS case_documents_client_select_own ON public.case_documents;
CREATE POLICY case_documents_client_select_own
  ON public.case_documents
  FOR SELECT
  TO authenticated
  USING (client_user_id = auth.uid());

DROP POLICY IF EXISTS case_workspaces_client_select_own ON public.case_workspaces;
CREATE POLICY case_workspaces_client_select_own
  ON public.case_workspaces
  FOR SELECT
  TO authenticated
  USING (client_user_id = auth.uid());

-- 3. Per-User Isolated AI Conversations (Ask AI)
CREATE TABLE IF NOT EXISTS public.client_ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_user_id UUID NOT NULL REFERENCES public.client_users(id) ON DELETE CASCADE,
  case_id UUID REFERENCES public.cases_showcase(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS client_ai_conversations_user_idx
  ON public.client_ai_conversations (client_user_id, updated_at DESC);

DROP TRIGGER IF EXISTS trg_client_ai_conversations_updated_at ON public.client_ai_conversations;
CREATE TRIGGER trg_client_ai_conversations_updated_at
  BEFORE UPDATE ON public.client_ai_conversations
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.client_ai_conversations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS client_ai_conversations_own_all ON public.client_ai_conversations;
CREATE POLICY client_ai_conversations_own_all
  ON public.client_ai_conversations
  FOR ALL
  TO authenticated
  USING (client_user_id = auth.uid())
  WITH CHECK (client_user_id = auth.uid());
