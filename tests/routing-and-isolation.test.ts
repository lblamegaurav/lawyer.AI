import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { getStatusRedirectPath } from "@/lib/auth/lawyer-session";
import { proxy } from "@/proxy";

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
  });

  it("ensures public, user, and lawyer UI files contain zero links or references to /admin", () => {
    const publicFiles = [
      "src/app/page.tsx",
      "src/app/lawyer/page.tsx",
      "src/app/user/login/page.tsx",
      "src/app/user/page.tsx",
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
    ];

    for (const rel of publicFiles) {
      const content = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
      expect(content).not.toMatch(/\/admin\b/);
    }
  });
});
