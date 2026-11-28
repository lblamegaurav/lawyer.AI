-- ============================================================================
-- LexVerify: Migration 0008 — Unified User + AI Conversation Summary Columns
-- Additive migration preserving all 0001-0007 schemas and RLS boundaries.
-- ============================================================================

ALTER TABLE public.case_workspaces
  ADD COLUMN IF NOT EXISTS ai_talk_summary TEXT,
  ADD COLUMN IF NOT EXISTS ai_talk_summary_updated_at TIMESTAMPTZ;
