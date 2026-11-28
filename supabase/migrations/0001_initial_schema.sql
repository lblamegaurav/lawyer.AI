-- ============================================================================
-- LexVerify: Verified Lawyer & Hidden Admin Verification Portal
-- PostgreSQL / Supabase Initial Schema, RLS Policies, Triggers & Private Bucket
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Helper Trigger Functions
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Public Users Table (Linked 1:1 with Supabase auth.users)
-- ----------------------------------------------------------------------------
CREATE TABLE public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(btrim(full_name)) >= 2 AND char_length(full_name) <= 160),
  email TEXT NOT NULL UNIQUE,
  mobile_number TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'lawyer' CHECK (role IN ('lawyer')),
  email_verified BOOLEAN NOT NULL DEFAULT false,
  mobile_verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX users_email_lower_uidx ON public.users (lower(email));
CREATE INDEX users_mobile_idx ON public.users (mobile_number);

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Lawyer Profiles Table (Verified Credentials + Practice Preferences)
-- ----------------------------------------------------------------------------
CREATE TABLE public.lawyer_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  state_bar_council TEXT NOT NULL,
  bar_enrollment_number TEXT NOT NULL UNIQUE,
  cop_number TEXT NOT NULL UNIQUE,
  year_of_enrollment INTEGER NOT NULL CHECK (
    year_of_enrollment >= 1960
    AND year_of_enrollment <= EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER
  ),
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    verification_status IN ('pending', 'active', 'rejected', 'suspended')
  ),
  resubmission_count INTEGER NOT NULL DEFAULT 0 CHECK (resubmission_count >= 0),
  rejection_reason TEXT,
  suspension_reason TEXT,
  verified_at TIMESTAMPTZ,
  verified_by TEXT,
  rejected_at TIMESTAMPTZ,
  suspended_at TIMESTAMPTZ,
  resubmitted_at TIMESTAMPTZ,

  -- Practice Preferences (Editable ONLY when verification_status = 'active')
  preferred_states TEXT[] NOT NULL DEFAULT '{}',
  preferred_jurisdictions JSONB NOT NULL DEFAULT '[]'::jsonb,
  court_levels TEXT[] NOT NULL DEFAULT '{}',
  case_categories TEXT[] NOT NULL DEFAULT '{}',
  consultation_mode TEXT CHECK (
    consultation_mode IS NULL OR consultation_mode IN ('in_person', 'video', 'both')
  ),
  languages_spoken TEXT[] NOT NULL DEFAULT '{}',
  office_city TEXT,
  bio TEXT CHECK (bio IS NULL OR char_length(bio) <= 2000),

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX lawyer_profiles_bar_enrollment_upper_uidx
  ON public.lawyer_profiles (upper(bar_enrollment_number));
CREATE UNIQUE INDEX lawyer_profiles_cop_upper_uidx
  ON public.lawyer_profiles (upper(cop_number));
CREATE INDEX lawyer_profiles_status_created_idx
  ON public.lawyer_profiles (verification_status, created_at ASC);
CREATE INDEX lawyer_profiles_state_council_idx
  ON public.lawyer_profiles (state_bar_council);

CREATE TRIGGER trg_lawyer_profiles_updated_at
  BEFORE UPDATE ON public.lawyer_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Defense-in-depth: Prevent non-service-role clients from altering immutable
-- credentials, status columns, or editing preferences before verification.
CREATE OR REPLACE FUNCTION public.guard_lawyer_profile_immutable_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
BEGIN
  IF jwt_role = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF OLD.verification_status <> 'active' THEN
    RAISE EXCEPTION 'Profile preferences cannot be edited while verification status is %', OLD.verification_status;
  END IF;

  IF NEW.user_id IS DISTINCT FROM OLD.user_id
    OR NEW.state_bar_council IS DISTINCT FROM OLD.state_bar_council
    OR NEW.bar_enrollment_number IS DISTINCT FROM OLD.bar_enrollment_number
    OR NEW.cop_number IS DISTINCT FROM OLD.cop_number
    OR NEW.year_of_enrollment IS DISTINCT FROM OLD.year_of_enrollment
    OR NEW.verification_status IS DISTINCT FROM OLD.verification_status
    OR NEW.resubmission_count IS DISTINCT FROM OLD.resubmission_count
    OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason
    OR NEW.suspension_reason IS DISTINCT FROM OLD.suspension_reason
    OR NEW.verified_at IS DISTINCT FROM OLD.verified_at
    OR NEW.verified_by IS DISTINCT FROM OLD.verified_by
    OR NEW.rejected_at IS DISTINCT FROM OLD.rejected_at
    OR NEW.suspended_at IS DISTINCT FROM OLD.suspended_at
    OR NEW.resubmitted_at IS DISTINCT FROM OLD.resubmitted_at THEN
    RAISE EXCEPTION 'Verified Bar credentials and verification status are immutable';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_lawyer_profile_immutable_fields
  BEFORE UPDATE ON public.lawyer_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_lawyer_profile_immutable_fields();

-- ----------------------------------------------------------------------------
-- 4. Lawyer Verification Documents (Private Storage Metadata)
-- ----------------------------------------------------------------------------
CREATE TABLE public.lawyer_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lawyer_profile_id UUID NOT NULL REFERENCES public.lawyer_profiles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL CHECK (document_type IN ('bar_certificate', 'govt_id')),
  storage_bucket TEXT NOT NULL DEFAULT 'lawyer-documents',
  storage_path TEXT NOT NULL UNIQUE,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('application/pdf', 'image/jpeg', 'image/png')),
  file_size_bytes INTEGER NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 5242880),
  sha256_checksum TEXT NOT NULL,
  is_current BOOLEAN NOT NULL DEFAULT true,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX lawyer_documents_current_uidx
  ON public.lawyer_documents (lawyer_profile_id, document_type)
  WHERE is_current = true;
CREATE INDEX lawyer_documents_profile_idx
  ON public.lawyer_documents (lawyer_profile_id, uploaded_at DESC);

-- ----------------------------------------------------------------------------
-- 5. Admin Audit Logs (Strictly Service-Role / Admin Portal Only)
-- ----------------------------------------------------------------------------
CREATE TABLE public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lawyer_profile_id UUID NOT NULL REFERENCES public.lawyer_profiles(id) ON DELETE CASCADE,
  admin_identifier TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('approved', 'rejected', 'suspended', 'reinstated', 'document_viewed')),
  previous_status TEXT,
  new_status TEXT,
  reason TEXT,
  checklist_verified JSONB,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX admin_audit_logs_profile_idx
  ON public.admin_audit_logs (lawyer_profile_id, created_at DESC);
CREATE INDEX admin_audit_logs_action_idx
  ON public.admin_audit_logs (action, created_at DESC);

-- ----------------------------------------------------------------------------
-- 6. OTP Verifications (Email & SMS 6-Digit Challenges)
-- ----------------------------------------------------------------------------
CREATE TABLE public.otp_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  channel TEXT NOT NULL CHECK (channel IN ('email', 'sms')),
  purpose TEXT NOT NULL CHECK (purpose IN ('registration', 'login_2fa')),
  target TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
  resend_available_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX otp_verifications_lookup_idx
  ON public.otp_verifications (channel, purpose, target, created_at DESC);

-- ----------------------------------------------------------------------------
-- 7. Persistent Admin Login Brute-Force Lockout Table
-- ----------------------------------------------------------------------------
CREATE TABLE public.admin_login_attempts (
  attempt_key TEXT PRIMARY KEY,
  failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  locked_until TIMESTAMPTZ,
  last_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_admin_login_attempts_updated_at
  BEFORE UPDATE ON public.admin_login_attempts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Atomic increment + 15-minute lockout after 3 failed attempts
CREATE OR REPLACE FUNCTION public.record_admin_login_failure(
  p_attempt_key TEXT,
  p_max_attempts INTEGER DEFAULT 3,
  p_lock_minutes INTEGER DEFAULT 15
)
RETURNS TABLE (
  failed_attempts INTEGER,
  locked_until TIMESTAMPTZ,
  is_locked BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.admin_login_attempts%ROWTYPE;
BEGIN
  INSERT INTO public.admin_login_attempts (attempt_key, failed_attempts, locked_until, last_attempt_at)
  VALUES (p_attempt_key, 1, NULL, now())
  ON CONFLICT (attempt_key) DO UPDATE
  SET
    failed_attempts = CASE
      WHEN public.admin_login_attempts.locked_until IS NOT NULL
        AND public.admin_login_attempts.locked_until <= now() THEN 1
      ELSE public.admin_login_attempts.failed_attempts + 1
    END,
    locked_until = CASE
      WHEN (
        CASE
          WHEN public.admin_login_attempts.locked_until IS NOT NULL
            AND public.admin_login_attempts.locked_until <= now() THEN 1
          ELSE public.admin_login_attempts.failed_attempts + 1
        END
      ) >= p_max_attempts THEN now() + make_interval(mins => p_lock_minutes)
      ELSE NULL
    END,
    last_attempt_at = now()
  RETURNING * INTO v_row;

  RETURN QUERY
  SELECT
    v_row.failed_attempts,
    v_row.locked_until,
    (v_row.locked_until IS NOT NULL AND v_row.locked_until > now());
END;
$$;

REVOKE ALL ON FUNCTION public.record_admin_login_failure(TEXT, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_admin_login_failure(TEXT, INTEGER, INTEGER) TO service_role;

-- ----------------------------------------------------------------------------
-- 8. Row-Level Security (RLS) Policies
-- ----------------------------------------------------------------------------
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lawyer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lawyer_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.otp_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_login_attempts ENABLE ROW LEVEL SECURITY;

-- Users: authenticated lawyer can read only their own user record
CREATE POLICY users_select_own
  ON public.users
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- Lawyer Profiles: authenticated lawyer can read own profile and update ONLY
-- practice preferences when active (enforced by trigger above)
CREATE POLICY lawyer_profiles_select_own
  ON public.lawyer_profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY lawyer_profiles_update_own_active
  ON public.lawyer_profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id AND verification_status = 'active')
  WITH CHECK (auth.uid() = user_id AND verification_status = 'active');

-- Lawyer Documents: authenticated lawyer can read metadata of their own docs
CREATE POLICY lawyer_documents_select_own
  ON public.lawyer_documents
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Note: admin_audit_logs, otp_verifications, and admin_login_attempts have
-- RLS enabled and ZERO policies for anon/authenticated -> strictly service_role only.

-- ----------------------------------------------------------------------------
-- 9. Private Supabase Storage Bucket for Verification Documents
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'lawyer-documents',
  'lawyer-documents',
  false,
  5242880,
  ARRAY['application/pdf', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE
SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['application/pdf', 'image/jpeg', 'image/png'];

-- Explicitly ensure no direct anon or authenticated object reads/writes in storage.objects;
-- all uploads and 5-minute signed URL generation run strictly through server-side service_role.
DROP POLICY IF EXISTS "Deny direct client access to lawyer-documents" ON storage.objects;
CREATE POLICY "Deny direct client access to lawyer-documents"
  ON storage.objects
  AS RESTRICTIVE
  FOR ALL
  TO authenticated, anon
  USING (bucket_id <> 'lawyer-documents')
  WITH CHECK (bucket_id <> 'lawyer-documents');
