-- ============================================================================
-- LexVerify: Migration 0002 — Profile Modal Extensions & NotebookLM Case Ledger
-- Additive migration (preserves all existing 0001 tables and security policies)
-- ============================================================================

-- 1. Extend public.lawyer_profiles with Profile Modal & Avatar fields
ALTER TABLE public.lawyer_profiles
  ADD COLUMN IF NOT EXISTS avatar_storage_path TEXT,
  ADD COLUMN IF NOT EXISTS session_fee_inr INTEGER CHECK (
    session_fee_inr IS NULL OR (session_fee_inr >= 0 AND session_fee_inr <= 500000)
  ),
  ADD COLUMN IF NOT EXISTS availability_days TEXT[] NOT NULL DEFAULT ARRAY['Mon','Tue','Wed','Thu','Fri'],
  ADD COLUMN IF NOT EXISTS availability_slot TEXT DEFAULT '10:00 AM – 06:00 PM',
  ADD COLUMN IF NOT EXISTS education TEXT,
  ADD COLUMN IF NOT EXISTS rating NUMERIC(2,1) NOT NULL DEFAULT 4.8,
  ADD COLUMN IF NOT EXISTS clients_served INTEGER NOT NULL DEFAULT 250;

-- Update immutability guard so rating & clients_served are also read-only system stats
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
    OR NEW.resubmitted_at IS DISTINCT FROM OLD.resubmitted_at
    OR NEW.rating IS DISTINCT FROM OLD.rating
    OR NEW.clients_served IS DISTINCT FROM OLD.clients_served THEN
    RAISE EXCEPTION 'Verified Bar credentials, system metrics, and verification status are immutable';
  END IF;

  RETURN NEW;
END;
$$;

-- 2. NotebookLM-Style Case Ledger Showcase Table
CREATE TABLE IF NOT EXISTS public.cases_showcase (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lawyer_profile_id UUID REFERENCES public.lawyer_profiles(id) ON DELETE CASCADE,
  case_ref TEXT NOT NULL,
  title TEXT NOT NULL,
  client_name TEXT NOT NULL,
  client_city TEXT NOT NULL,
  practice_area TEXT NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  court_level TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new_inquiry' CHECK (
    status IN ('new_inquiry', 'active', 'closed')
  ),
  summary TEXT NOT NULL,
  key_facts JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_showcase BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cases_showcase_lawyer_received_idx
  ON public.cases_showcase (lawyer_profile_id, received_at DESC);
CREATE INDEX IF NOT EXISTS cases_showcase_status_received_idx
  ON public.cases_showcase (status, received_at DESC);

DROP TRIGGER IF EXISTS trg_cases_showcase_updated_at ON public.cases_showcase;
CREATE TRIGGER trg_cases_showcase_updated_at
  BEFORE UPDATE ON public.cases_showcase
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 3. RLS for cases_showcase
ALTER TABLE public.cases_showcase ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cases_showcase_select_active_lawyer ON public.cases_showcase;
CREATE POLICY cases_showcase_select_active_lawyer
  ON public.cases_showcase
  FOR SELECT
  TO authenticated
  USING (
    lawyer_profile_id IS NULL
    OR EXISTS (
      SELECT 1
      FROM public.lawyer_profiles lp
      WHERE lp.id = cases_showcase.lawyer_profile_id
        AND lp.user_id = auth.uid()
        AND lp.verification_status = 'active'
    )
  );

DROP POLICY IF EXISTS cases_showcase_update_own_active_lawyer ON public.cases_showcase;
CREATE POLICY cases_showcase_update_own_active_lawyer
  ON public.cases_showcase
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.lawyer_profiles lp
      WHERE lp.id = cases_showcase.lawyer_profile_id
        AND lp.user_id = auth.uid()
        AND lp.verification_status = 'active'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.lawyer_profiles lp
      WHERE lp.id = cases_showcase.lawyer_profile_id
        AND lp.user_id = auth.uid()
        AND lp.verification_status = 'active'
    )
  );

-- 4. Seed global showcase rows (lawyer_profile_id IS NULL) if empty
INSERT INTO public.cases_showcase (
  lawyer_profile_id,
  case_ref,
  title,
  client_name,
  client_city,
  practice_area,
  received_at,
  court_level,
  status,
  summary,
  key_facts,
  is_showcase
)
SELECT * FROM (
  VALUES
    (
      NULL::uuid,
      'LEX-2026-0418',
      'Anticipatory Bail & Quashing Petition — FIR u/s 420/406 IPC',
      'Rohan Malhotra',
      'Noida, UP',
      'Criminal Defense',
      TIMESTAMPTZ '2026-11-28 11:20:00+05:30',
      'High Court',
      'new_inquiry',
      'Commercial vendor dispute escalated into criminal breach of trust FIR at Sector 20 Police Station. Seeking urgent anticipatory bail and Section 528 BNSS quashing petition.',
      '["FIR registered 48 hours ago; no prior criminal antecedents","Underlying contract contains arbitration clause","Urgent hearing requested before Allahabad High Court"]'::jsonb,
      true
    ),
    (
      NULL::uuid,
      'LEX-2026-0415',
      'Delayed Possession & Interest Claim — RERA Execution Appeal',
      'Meenakshi Iyer',
      'Gurugram, HR',
      'Real Estate',
      TIMESTAMPTZ '2026-11-27 16:45:00+05:30',
      'Tribunals',
      'new_inquiry',
      'Homebuyer obtained RERA refund order in 2025; builder failed to remit accrued interest despite recovery certificate.',
      '["UP RERA recovery certificate issued Aug 2025","Principal recovered; ₹14.2L interest pending","Execution petition ready for filing"]'::jsonb,
      true
    ),
    (
      NULL::uuid,
      'LEX-2026-0411',
      'Commercial Lease Termination & Mesne Profits Recovery Suit',
      'Kestrel Logistics Pvt. Ltd.',
      'New Delhi',
      'Civil Litigation',
      TIMESTAMPTZ '2026-11-26 10:15:00+05:30',
      'District Court',
      'active',
      'Warehouse lessee defaulted on 4 months rent after lock-in period; summary suit under Order XXXVII CPC initiated at Saket Commercial Court.',
      '["Registered lease deed valid through Mar 2028","Statutory notice served via speed post & email","Claim value: ₹38,50,000 plus pendente lite interest"]'::jsonb,
      true
    ),
    (
      NULL::uuid,
      'LEX-2026-0404',
      'Founders SHA Dispute & Oppression Petition u/s 241 Companies Act',
      'Ananya Deshmukh',
      'Mumbai, MH',
      'Corporate',
      TIMESTAMPTZ '2026-11-24 14:30:00+05:30',
      'Tribunals',
      'active',
      'Minority co-founder (26% equity) diluted without special resolution notice ahead of Series A bridge round.',
      '["Board meeting convened without 7-day statutory notice","Shareholders Agreement veto rights breached","Interim status-quo relief sought before NCLT Mumbai"]'::jsonb,
      true
    ),
    (
      NULL::uuid,
      'LEX-2026-0398',
      'UPI Account Freeze & Cyber Cell Representation',
      'Vikramaditya Joshi',
      'Bengaluru, KA',
      'Cyber Crime',
      TIMESTAMPTZ '2026-11-22 18:10:00+05:30',
      'District Court',
      'active',
      'Merchant current account frozen due to downstream Layer-3 P2P transaction flagged in NCRP complaint.',
      '["Only ₹42,000 disputed; entire ₹18L balance marked lien","KYC, GST invoices & bank trail compiled","Application u/s 497 BNSS for de-freezing account"]'::jsonb,
      true
    ),
    (
      NULL::uuid,
      'LEX-2026-0391',
      'Mutual Consent Divorce & Child Custody Settlement Deed',
      'Priya & Siddharth Kapoor',
      'New Delhi',
      'Family Law',
      TIMESTAMPTZ '2026-11-20 12:00:00+05:30',
      'District Court',
      'closed',
      'Drafted comprehensive settlement agreement and completed Second Motion decree with cooling-off waiver.',
      '["Separated 22 months prior to filing","Joint parenting schedule finalized","Decree granted in Family Court, Patiala House"]'::jsonb,
      true
    ),
    (
      NULL::uuid,
      'LEX-2026-0386',
      'GST Input Tax Credit Denial — Section 73 Writ Challenge',
      'Surya Precision Components',
      'Jaipur, RJ',
      'Tax',
      TIMESTAMPTZ '2026-11-18 09:45:00+05:30',
      'High Court',
      'closed',
      'Challenged retrospective ITC reversal where supplier registration was cancelled subsequent to bona fide tax-paid purchase.',
      '["E-way bills and bank RTGS records verified","Relied on Delhi & Calcutta HC precedents","Assessment order remanded with stay on recovery"]'::jsonb,
      true
    )
) AS seed(
  lawyer_profile_id,
  case_ref,
  title,
  client_name,
  client_city,
  practice_area,
  received_at,
  court_level,
  status,
  summary,
  key_facts,
  is_showcase
)
WHERE NOT EXISTS (SELECT 1 FROM public.cases_showcase LIMIT 1);
