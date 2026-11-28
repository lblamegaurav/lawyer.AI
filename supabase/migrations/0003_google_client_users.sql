-- ============================================================================
-- LexVerify: Migration 0003 — Client Users (Google Sign-In Only, No PIN)
-- Additive migration preserving all Lawyer & Admin tables and RLS policies
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.client_users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT,
  avatar_url TEXT,
  provider TEXT NOT NULL DEFAULT 'google',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS client_users_email_lower_uidx
  ON public.client_users (lower(email));

DROP TRIGGER IF EXISTS trg_client_users_updated_at ON public.client_users;
CREATE TRIGGER trg_client_users_updated_at
  BEFORE UPDATE ON public.client_users
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.client_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS client_users_select_own ON public.client_users;
CREATE POLICY client_users_select_own
  ON public.client_users
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);
