-- ============================================================================
-- LexVerify: Migration 0006 — Document Extraction Status & AI Overview / Analysis
-- Additive migration (preserves all 0001-0005 tables and policies)
-- ============================================================================

ALTER TABLE public.case_documents
  DROP CONSTRAINT IF EXISTS case_documents_doc_type_check;

ALTER TABLE public.case_documents
  ADD CONSTRAINT case_documents_doc_type_check CHECK (
    doc_type IN ('pdf', 'docx', 'image', 'note')
  );

ALTER TABLE public.case_documents
  ADD COLUMN IF NOT EXISTS extraction_status TEXT NOT NULL DEFAULT 'completed' CHECK (
    extraction_status IN ('pending', 'completed', 'failed')
  ),
  ADD COLUMN IF NOT EXISTS extraction_error TEXT;

ALTER TABLE public.case_workspaces
  ADD COLUMN IF NOT EXISTS ai_overview TEXT,
  ADD COLUMN IF NOT EXISTS ai_overview_updated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ai_analysis TEXT,
  ADD COLUMN IF NOT EXISTS ai_analysis_updated_at TIMESTAMPTZ;
