import { NextResponse } from "next/server";
import {
  getAuthenticatedClientUser,
  type AuthenticatedClientUser,
} from "@/lib/auth/user-session";

export type AuthorizedClientContext =
  | { ok: true; user: AuthenticatedClientUser }
  | { ok: false; response: NextResponse };

export async function authorizeClientUser(): Promise<AuthorizedClientContext> {
  const user = await getAuthenticatedClientUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Client sign-in required." },
        { status: 401 }
      ),
    };
  }
  return { ok: true, user };
}
