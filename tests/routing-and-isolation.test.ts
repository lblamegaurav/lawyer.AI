import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { getStatusRedirectPath } from "@/lib/auth/lawyer-session";
import { proxy } from "@/proxy";
import { GET as startGoogleOAuth } from "@/app/api/auth/user/google/start/route";

describe("Status Routing, RBAC Isolation & Zero Public Admin Exposure", () => {
  it("maps lawyer verification statuses to exact portal routes", () => {
    expect(getStatusRedirectPath("pending")).toBe("/verification-pending");
    expect(getStatusRedirectPath("rejected")).toBe("/verification-rejected");
    expect(getStatusRedirectPath("suspended")).toBe("/account-suspended");
    expect(getStatusRedirectPath("active")).toBe("/dashboard");
  });

  it("blocks lawyer/unauthenticated access to /api/admin/* and enforces noindex headers", async () => {
    process.env.ADMIN_JWT_SECRET =
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    process.env.ADMIN_EMAIL = "registrar@lexverify.in";
    process.env.ADMIN_MASTER_PASSWORD_HASH = "scrypt$00$00";
    process.env.ADMIN_SECRET_PIN = "123456";

    const apiReq = new NextRequest("http://localhost:3000/api/admin/lawyers", {
      headers: {
        cookie: "sb-project-auth-token=fake-lawyer-jwt",
      },
    });
    const apiRes = await proxy(apiReq);
    expect(apiRes.status).toBe(401);
    expect(apiRes.headers.get("x-robots-tag")).toContain("noindex");

    const dashReq = new NextRequest("http://localhost:3000/admin/dashboard");
    const dashRes = await proxy(dashReq);
    expect(dashRes.status).toBe(307);
    expect(dashRes.headers.get("location")).toBe("http://localhost:3000/admin");
    expect(dashRes.headers.get("x-robots-tag")).toContain("noindex");

    const userReq = new NextRequest("http://localhost:3000/user");
    const userRes = await proxy(userReq);
    expect(userRes.status).toBe(307);
    expect(userRes.headers.get("location")).toBe("http://localhost:3000/user/login");

    const askAiReq = new NextRequest("http://localhost:3000/user/ask-ai");
    const askAiRes = await proxy(askAiReq);
    expect(askAiRes.status).toBe(307);
    expect(askAiRes.headers.get("location")).toBe("http://localhost:3000/user/login");

    const clientDashReq = new NextRequest("http://localhost:3000/client/dashboard");
    const clientDashRes = await proxy(clientDashReq);
    expect(clientDashRes.status).toBe(307);
    expect(clientDashRes.headers.get("location")).toBe("http://localhost:3000/user/login");
  });

  it("ensures public, user, and lawyer UI files contain zero links or references to /admin", () => {
    const publicFiles = [
      "src/app/page.tsx",
      "src/app/lawyer/page.tsx",
      "src/app/user/login/page.tsx",
      "src/app/user/page.tsx",
      "src/app/user/cases/[id]/page.tsx",
      "src/app/user/ask-ai/page.tsx",
      "src/app/client/dashboard/page.tsx",
      "src/app/client/cases/[id]/page.tsx",
      "src/components/user/UserPortalClient.tsx",
      "src/components/user/ClientCaseWorkspaceClient.tsx",
      "src/components/user/UserAskAiClient.tsx",
      "src/components/ui/PortalHeader.tsx",
      "src/components/auth/AuthPalette.tsx",
      "src/components/auth/UserGoogleLoginCard.tsx",
      "src/components/auth/LawyerLoginForm.tsx",
      "src/components/auth/LawyerRegisterForm.tsx",
      "src/components/lawyer/VerifiedDashboardClient.tsx",
      "src/components/lawyer/CaseLedger.tsx",
      "src/components/lawyer/ProfileEditorModal.tsx",
      "src/components/lawyer/VerificationPendingDossier.tsx",
      "src/components/lawyer/VerificationRejectedForm.tsx",
      "src/app/dashboard/cases/[id]/page.tsx",
      "src/app/dashboard/cases/[id]/not-found.tsx",
      "src/components/lawyer/workspace/CaseWorkspaceClient.tsx",
      "src/components/lawyer/workspace/SourcesSidebar.tsx",
      "src/components/lawyer/workspace/StudioRightSidebar.tsx",
      "src/components/lawyer/workspace/AiTalkStage.tsx",
      "src/components/lawyer/workspace/DirectTalkStage.tsx",
      "src/components/lawyer/workspace/RecordsStage.tsx",
      "src/components/lawyer/workspace/ResultsStage.tsx",
      "src/components/lawyer/workspace/HearingsStage.tsx",
      "src/components/lawyer/workspace/AppointmentsStage.tsx",
      "src/components/lawyer/workspace/DocumentReaderModal.tsx",
      "src/components/lawyer/workspace/AttachmentModal.tsx",
      "src/components/lawyer/workspace/WorkspacePillInputBar.tsx",
    ];

    for (const rel of publicFiles) {
      const content = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
      expect(content).not.toMatch(/\/admin\b/);
    }
  });

  it("redirects directly to Google OAuth authenticator when GOOGLE_CLIENT_ID is configured", async () => {
    const prevId = process.env.GOOGLE_CLIENT_ID;
    const prevSecret = process.env.GOOGLE_CLIENT_SECRET;
    const prevSupa = process.env.NEXT_PUBLIC_SUPABASE_URL;

    try {
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      delete process.env.GOOGLE_CLIENT_ID;
      delete process.env.GOOGLE_CLIENT_SECRET;

      const unconfiguredRes = await startGoogleOAuth(
        new NextRequest("http://localhost:3000/api/auth/user/google/start")
      );
      expect(unconfiguredRes.status).toBe(307);
      expect(unconfiguredRes.headers.get("location")).toBe(
        "http://localhost:3000/user/login?error=google_oauth_unconfigured"
      );

      process.env.GOOGLE_CLIENT_ID = "1234567890-abc.apps.googleusercontent.com";
      process.env.GOOGLE_CLIENT_SECRET = "GOCSPX-test-secret";

      const oauthRes = await startGoogleOAuth(
        new NextRequest("http://localhost:3000/api/auth/user/google/start")
      );
      expect(oauthRes.status).toBe(307);
      const location = oauthRes.headers.get("location") ?? "";
      expect(location.startsWith("https://accounts.google.com/o/oauth2/v2/auth?")).toBe(true);
      expect(location).toContain("redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fapi%2Fauth%2Fuser%2Fgoogle%2Fcallback");
      expect(oauthRes.headers.get("set-cookie")).toContain("lexverify_google_oauth_state=");
    } finally {
      if (prevId === undefined) delete process.env.GOOGLE_CLIENT_ID;
      else process.env.GOOGLE_CLIENT_ID = prevId;
      if (prevSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
      else process.env.GOOGLE_CLIENT_SECRET = prevSecret;
      if (prevSupa === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      else process.env.NEXT_PUBLIC_SUPABASE_URL = prevSupa;
    }
  });
});
