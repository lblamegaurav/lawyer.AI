-- ============================================================================
-- LexVerify: Migration 0004 — 3-Pane Case Workspace & Client-Ready Architecture
-- Additive migration (preserves all 0001-0003 tables and security policies)
-- ============================================================================

-- 1. Add nullable client_user_id to cases_showcase for seamless future Client Portal linking
ALTER TABLE public.cases_showcase
  ADD COLUMN IF NOT EXISTS client_user_id UUID REFERENCES public.client_users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS cases_showcase_client_user_idx
  ON public.cases_showcase (client_user_id, received_at DESC);

-- 2. Case Documents Table (Client Uploads & Lawyer Notes per Case)
CREATE TABLE IF NOT EXISTS public.case_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases_showcase(id) ON DELETE CASCADE,
  lawyer_profile_id UUID NOT NULL REFERENCES public.lawyer_profiles(id) ON DELETE CASCADE,
  client_user_id UUID REFERENCES public.client_users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  doc_type TEXT NOT NULL DEFAULT 'pdf' CHECK (doc_type IN ('pdf', 'image', 'note')),
  mime_type TEXT NOT NULL DEFAULT 'application/pdf',
  file_size_bytes INTEGER NOT NULL DEFAULT 0 CHECK (file_size_bytes >= 0 AND file_size_bytes <= 5242880),
  source_tag TEXT NOT NULL DEFAULT 'Client Upload' CHECK (source_tag IN ('Client Upload', 'Lawyer Note')),
  selected_for_ai BOOLEAN NOT NULL DEFAULT true,
  content_text TEXT NOT NULL DEFAULT '',
  storage_bucket TEXT,
  storage_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS case_documents_case_idx
  ON public.case_documents (case_id, created_at ASC);
CREATE INDEX IF NOT EXISTS case_documents_lawyer_idx
  ON public.case_documents (lawyer_profile_id);

DROP TRIGGER IF EXISTS trg_case_documents_updated_at ON public.case_documents;
CREATE TRIGGER trg_case_documents_updated_at
  BEFORE UPDATE ON public.case_documents
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.case_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS case_documents_lawyer_all ON public.case_documents;
CREATE POLICY case_documents_lawyer_all
  ON public.case_documents
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.lawyer_profiles lp
      WHERE lp.id = case_documents.lawyer_profile_id
        AND lp.user_id = auth.uid()
        AND lp.verification_status = 'active'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.lawyer_profiles lp
      WHERE lp.id = case_documents.lawyer_profile_id
        AND lp.user_id = auth.uid()
        AND lp.verification_status = 'active'
    )
  );

-- 3. Case Workspaces State Table (AI Talk, Direct Talk, Records, Results, Hearings, Appointments, Outputs)
CREATE TABLE IF NOT EXISTS public.case_workspaces (
  case_id UUID PRIMARY KEY REFERENCES public.cases_showcase(id) ON DELETE CASCADE,
  lawyer_profile_id UUID NOT NULL REFERENCES public.lawyer_profiles(id) ON DELETE CASCADE,
  client_user_id UUID REFERENCES public.client_users(id) ON DELETE SET NULL,
  vakalatnama_status TEXT NOT NULL DEFAULT 'Executed by Client' CHECK (
    vakalatnama_status IN ('Not Filed', 'Executed by Client', 'Filed in Court')
  ),
  scratchpad TEXT NOT NULL DEFAULT '',
  ai_messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  client_messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  records JSONB NOT NULL DEFAULT '[]'::jsonb,
  results JSONB NOT NULL DEFAULT '[]'::jsonb,
  hearings JSONB NOT NULL DEFAULT '[]'::jsonb,
  appointments JSONB NOT NULL DEFAULT '[]'::jsonb,
  saved_outputs JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS case_workspaces_lawyer_idx
  ON public.case_workspaces (lawyer_profile_id);

DROP TRIGGER IF EXISTS trg_case_workspaces_updated_at ON public.case_workspaces;
CREATE TRIGGER trg_case_workspaces_updated_at
  BEFORE UPDATE ON public.case_workspaces
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.case_workspaces ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS case_workspaces_lawyer_all ON public.case_workspaces;
CREATE POLICY case_workspaces_lawyer_all
  ON public.case_workspaces
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.lawyer_profiles lp
      WHERE lp.id = case_workspaces.lawyer_profile_id
        AND lp.user_id = auth.uid()
        AND lp.verification_status = 'active'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.lawyer_profiles lp
      WHERE lp.id = case_workspaces.lawyer_profile_id
        AND lp.user_id = auth.uid()
        AND lp.verification_status = 'active'
    )
  );
