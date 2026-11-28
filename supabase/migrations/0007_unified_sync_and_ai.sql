-- ============================================================================
-- LexVerify: Migration 0007 — Real-Time Client <-> Lawyer Sync, Audit & AI Safety
-- Additive migration preserving all 0001-0006 schemas and RLS boundaries.
-- ============================================================================

-- 1. Track explicit lawyer vs. client note visibility on case_documents
ALTER TABLE public.case_documents
  ADD COLUMN IF NOT EXISTS is_private_lawyer_note BOOLEAN NOT NULL DEFAULT false;

-- Strictly prevent clients from selecting private lawyer-only documents via RLS
DROP POLICY IF EXISTS case_documents_client_select_own ON public.case_documents;
CREATE POLICY case_documents_client_select_own
  ON public.case_documents
  FOR SELECT
  TO authenticated
  USING (
    client_user_id = auth.uid()
    AND is_private_lawyer_note = false
  );

-- 2. Structured relational mirrors for high-volume queries & RLS isolation
CREATE TABLE IF NOT EXISTS public.case_ai_summaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases_showcase(id) ON DELETE CASCADE,
  summary_kind TEXT NOT NULL DEFAULT 'synthesis' CHECK (summary_kind IN ('synthesis', 'overview', 'analysis')),
  content TEXT NOT NULL,
  citations JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS case_ai_summaries_case_idx
  ON public.case_ai_summaries (case_id, updated_at DESC);

ALTER TABLE public.case_ai_summaries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS case_ai_summaries_member_select ON public.case_ai_summaries;
CREATE POLICY case_ai_summaries_member_select
  ON public.case_ai_summaries
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.cases_showcase c
      LEFT JOIN public.lawyer_profiles lp ON lp.id = c.lawyer_profile_id
      WHERE c.id = case_ai_summaries.case_id
        AND (
          c.client_user_id = auth.uid()
          OR (lp.user_id = auth.uid() AND lp.verification_status = 'active')
        )
    )
  );
