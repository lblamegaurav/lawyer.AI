import { NextResponse } from "next/server";
import { getAuthenticatedLawyerUserId } from "@/lib/auth/lawyer-session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { profileUpdateSchema } from "@/lib/validation/profile";
import { mutateLocalDb, readLocalDb } from "@/lib/local-store/db";
import {
  refreshLawyerSyncCookies,
  syncLocalDbFromBrowserCookies,
} from "@/lib/local-store/browser-sync";

export async function GET() {
  try {
    const userId = await getAuthenticatedLawyerUserId();
    if (!userId) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    if (!isSupabaseConfigured()) {
      await syncLocalDbFromBrowserCookies(userId);
      const db = await readLocalDb();
      const user = db.users.find((u) => u.id === userId);
      const profile = db.lawyer_profiles.find((p) => p.user_id === userId);
      if (!user || !profile) {
        return NextResponse.json({ error: "Profile not found." }, { status: 404 });
      }
      return NextResponse.json({
        user: {
          id: user.id,
          full_name: user.full_name,
          email: user.email,
          mobile_number: user.mobile_number,
          email_verified: user.email_verified,
          mobile_verified: user.mobile_verified,
        },
        profile,
      });
    }

    const adminClient = createSupabaseAdminClient();
    const [userRes, profileRes] = await Promise.all([
      adminClient
        .from("users")
        .select("id, full_name, email, mobile_number, email_verified, mobile_verified")
        .eq("id", userId)
        .single(),
      adminClient
        .from("lawyer_profiles")
        .select("*")
        .eq("user_id", userId)
        .single(),
    ]);

    if (userRes.error || profileRes.error) {
      return NextResponse.json({ error: "Profile not found." }, { status: 404 });
    }

    return NextResponse.json({
      user: userRes.data,
      profile: profileRes.data,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load profile." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const userId = await getAuthenticatedLawyerUserId();
    if (!userId) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = profileUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Invalid profile payload. Verified identity fields cannot be modified.",
        },
        { status: 400 }
      );
    }

    const input = parsed.data;

    if (!isSupabaseConfigured()) {
      await syncLocalDbFromBrowserCookies(userId);
      const result = await mutateLocalDb((db) => {
        const profile = db.lawyer_profiles.find((p) => p.user_id === userId);
        if (!profile) {
          return { status: 404, error: "Lawyer profile not found.", profile: null };
        }
        if (profile.verification_status !== "active") {
          return {
            status: 403,
            error:
              "Profile preferences can only be updated after Bar verification is active.",
            profile: null,
          };
        }

        profile.preferred_states = input.preferredStates;
        if (input.preferredJurisdictions !== undefined) {
          profile.preferred_jurisdictions = input.preferredJurisdictions;
        }
        profile.court_levels = input.courtLevels;
        profile.case_categories = input.caseCategories;
        if (input.consultationMode !== undefined) {
          profile.consultation_mode = input.consultationMode;
        }
        profile.languages_spoken = input.languagesSpoken;
        profile.office_city = input.officeCity;
        profile.bio = input.bio;
        if (input.sessionFeeInr !== undefined) {
          profile.session_fee_inr = input.sessionFeeInr;
        }
        if (input.availabilityDays !== undefined) {
          profile.availability_days = input.availabilityDays;
        }
        if (input.availabilitySlot !== undefined) {
          profile.availability_slot = input.availabilitySlot;
        }
        if (input.education !== undefined) {
          profile.education = input.education;
        }
        profile.updated_at = new Date().toISOString();

        return { status: 200, error: null, profile };
      });

      if (result.error) {
        return NextResponse.json({ error: result.error }, { status: result.status });
      }
      const latestDb = await readLocalDb();
      const response = NextResponse.json({ profile: result.profile });
      await refreshLawyerSyncCookies(response, request, latestDb, userId);
      return response;
    }

    const adminClient = createSupabaseAdminClient();
    const { data: existingProfile, error: fetchErr } = await adminClient
      .from("lawyer_profiles")
      .select("id, verification_status")
      .eq("user_id", userId)
      .single();

    if (fetchErr || !existingProfile) {
      return NextResponse.json({ error: "Lawyer profile not found." }, { status: 404 });
    }

    if (existingProfile.verification_status !== "active") {
      return NextResponse.json(
        { error: "Profile preferences can only be updated after Bar verification is active." },
        { status: 403 }
      );
    }

    const updatePayload: Record<string, unknown> = {
      preferred_states: input.preferredStates,
      court_levels: input.courtLevels,
      case_categories: input.caseCategories,
      languages_spoken: input.languagesSpoken,
      office_city: input.officeCity,
      bio: input.bio,
    };

    if (input.preferredJurisdictions !== undefined) {
      updatePayload.preferred_jurisdictions = input.preferredJurisdictions;
    }
    if (input.consultationMode !== undefined) {
      updatePayload.consultation_mode = input.consultationMode;
    }
    if (input.sessionFeeInr !== undefined) {
      updatePayload.session_fee_inr = input.sessionFeeInr;
    }
    if (input.availabilityDays !== undefined) {
      updatePayload.availability_days = input.availabilityDays;
    }
    if (input.availabilitySlot !== undefined) {
      updatePayload.availability_slot = input.availabilitySlot;
    }
    if (input.education !== undefined) {
      updatePayload.education = input.education;
    }

    const { data: updated, error: updateErr } = await adminClient
      .from("lawyer_profiles")
      .update(updatePayload)
      .eq("id", existingProfile.id)
      .eq("verification_status", "active")
      .select("*")
      .single();

    if (updateErr || !updated) {
      return NextResponse.json(
        { error: "Failed to save profile preferences." },
        { status: 500 }
      );
    }

    return NextResponse.json({ profile: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update profile." },
      { status: 500 }
    );
  }
}
