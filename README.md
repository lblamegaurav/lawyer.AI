https://lore-taupe.vercel.app/lawyer
use for admin veification the ... 
registrar@lexverify.in
Admin@2026!LexVerify
482910




# LexVerify · Verified Lawyer & Isolated Admin Verification Portal

A production-ready Next.js (App Router) + TypeScript + Tailwind CSS + Supabase portal featuring two isolated interfaces:

1. **Public & Verified Lawyer Portal** (`/`, `/verification-pending`, `/verification-rejected`, `/account-suspended`, `/dashboard`, `/dashboard/profile`)
2. **Hidden, PIN-Protected Admin Verification Portal** (`/admin`, `/admin/dashboard`)

---

## Architecture & Security Controls

- **Zero Public Admin Exposure:** No links, navigation items, or client references to `/admin` exist in the public or lawyer interfaces. `/admin*` and `/api/admin*` emit `X-Robots-Tag: noindex, nofollow, noarchive` and `Cache-Control: no-store`.
- **Hardened Admin Gate (`/admin`):**
  - Requires Admin Email + scrypt-hashed Master Password + 6-digit Security PIN verified with SHA-256 constant-time comparison (`crypto.timingSafeEqual`).
  - Persists failed attempts in `admin_login_attempts` and locks access for **15 minutes after 3 failed attempts**.
  - Issues an isolated `admin_session` JWT (`HttpOnly`, `SameSite=Strict`, protocol-aware `Secure` flag for HTTPS and plain-HTTP LAN dev compatibility) with a rolling **30-minute idle expiration**, completely separate from lawyer JWTs.
- **Strict Lawyer Authenticity & Private Document Vault:**
  - Registration requires 6-digit OTP verification on both Email (SMTP or local dev preview) and Mobile (Twilio SMS or local dev preview) with 60-second resend cooldowns.
  - Uploaded Bar Council ID/COP and Government Photo ID documents undergo server-side **magic-byte binary MIME verification** (`PDF`, `JPG`, `PNG`, max 5 MB) and are stored exclusively in private storage (`lawyer-documents` bucket in Supabase Cloud, or `.local-data/vault/` in local mode).
  - Admin document inspection mints **5-minute (`300s`) signed URLs** on demand and records a `document_viewed` audit entry.
- **Database Defense-in-Depth:**
  - `UNIQUE` constraints on `email`, `mobile_number`, `bar_enrollment_number`, and `cop_number`.
  - Row-Level Security (RLS) across all tables plus a PostgreSQL `BEFORE UPDATE` trigger (`guard_lawyer_profile_immutable_fields`) preventing non-service-role clients from altering verified credentials, status columns, or editing preferences prior to activation.

---

## Local / LAN & Cloud Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Environment Configuration (`.env.local`)
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```
- **Local Development / LAN Access (`http://localhost:3000` & `http://192.168.x.x:3000`):**
  - When `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` are left empty, the portal uses the persistent local store & private vault in `.local-data/`.
  - When `SMTP_*` / `TWILIO_*` are left empty and `ALLOW_DEV_OTP_PREVIEW=true`, 6-digit OTPs are logged to the server terminal and displayed in the local dev preview banner so you can test the full registration & 2FA flow immediately.
  - Local network dev origins are auto-detected via `next.config.ts` (`allowedDevOrigins`) and can be extended via `ALLOWED_DEV_ORIGINS`.
- **Cloud Production (Supabase + SMTP + Twilio):**
  - Populate `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SMTP_*`, and `TWILIO_*` in `.env.local` and set `ALLOW_DEV_OTP_PREVIEW=false`.
  - Apply [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql) in your Supabase SQL Editor.

### 3. Generate Cryptographic Secrets & Admin Password Hash
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
node scripts/hash-admin-password.mjs "YourStrongMasterPassword123!"
```

### 4. Verify & Run
```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run dev
```
