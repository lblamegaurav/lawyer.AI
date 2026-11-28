import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import {
  getAdminAuthEnv,
  getPublicSupabaseEnv,
  isSecureRequest,
  isSupabaseConfigured,
} from "@/lib/env";
import {
  ADMIN_SESSION_COOKIE,
  getAdminCookieOptions,
  signAdminSessionJwt,
  verifyAdminSessionJwt,
} from "@/lib/security/admin-session";
import {
  LOCAL_LAWYER_SESSION_COOKIE,
  LOCAL_USER_SESSION_COOKIE,
  verifyLocalClientUserJwt,
  verifyLocalLawyerSessionJwt,
} from "@/lib/local-store/db";

function applyAdminHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  response.headers.set("Cache-Control", "no-store, max-age=0");
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // --------------------------------------------------------------------------
  // 1. Isolated Hidden Admin Portal & Admin APIs (/admin*, /api/admin*)
  // --------------------------------------------------------------------------
  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    const isAdminLoginEndpoint = pathname === "/api/admin/login";
    const isAdminLogoutEndpoint = pathname === "/api/admin/logout";

    if (isAdminLoginEndpoint || isAdminLogoutEndpoint) {
      return applyAdminHeaders(NextResponse.next());
    }

    let jwtSecret = "";
    try {
      jwtSecret = getAdminAuthEnv().jwtSecret;
    } catch {
      if (pathname.startsWith("/api/admin")) {
        return applyAdminHeaders(
          NextResponse.json(
            { error: "Admin security configuration is missing." },
            { status: 503 }
          )
        );
      }
      return applyAdminHeaders(NextResponse.next());
    }

    const rawToken = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    const verified = rawToken ? await verifyAdminSessionJwt(rawToken, jwtSecret) : null;

    if (pathname.startsWith("/api/admin")) {
      if (!verified) {
        return applyAdminHeaders(
          NextResponse.json({ error: "Admin authorization required." }, { status: 401 })
        );
      }

      const response = applyAdminHeaders(NextResponse.next());
      const refreshed = await signAdminSessionJwt({
        adminEmail: verified.sub,
        secret: jwtSecret,
        absoluteExp: verified.absoluteExp,
        jti: verified.jti,
      });
      response.cookies.set({
        ...getAdminCookieOptions(refreshed.maxAgeSeconds, request),
        value: refreshed.token,
      });
      return response;
    }

    if (pathname.startsWith("/admin/dashboard")) {
      if (!verified) {
        return applyAdminHeaders(
          NextResponse.redirect(new URL("/admin", request.url))
        );
      }
      const response = applyAdminHeaders(NextResponse.next());
      const refreshed = await signAdminSessionJwt({
        adminEmail: verified.sub,
        secret: jwtSecret,
        absoluteExp: verified.absoluteExp,
        jti: verified.jti,
      });
      response.cookies.set({
        ...getAdminCookieOptions(refreshed.maxAgeSeconds, request),
        value: refreshed.token,
      });
      return response;
    }

    if (pathname === "/admin" && verified) {
      const response = applyAdminHeaders(
        NextResponse.redirect(new URL("/admin/dashboard", request.url))
      );
      const refreshed = await signAdminSessionJwt({
        adminEmail: verified.sub,
        secret: jwtSecret,
        absoluteExp: verified.absoluteExp,
        jti: verified.jti,
      });
      response.cookies.set({
        ...getAdminCookieOptions(refreshed.maxAgeSeconds, request),
        value: refreshed.token,
      });
      return response;
    }

    return applyAdminHeaders(NextResponse.next());
  }

  // --------------------------------------------------------------------------
  // 2. Public, User & Lawyer Portal Routes
  // --------------------------------------------------------------------------
  const isProtectedLawyerPage =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/verification-pending") ||
    pathname.startsWith("/verification-rejected") ||
    pathname.startsWith("/account-suspended");

  const isProtectedUserPage =
    pathname === "/user" ||
    pathname === "/client" ||
    pathname.startsWith("/client/") ||
    (pathname.startsWith("/user/") && pathname !== "/user/login");

  if (!isSupabaseConfigured()) {
    if (isProtectedLawyerPage) {
      const localToken = request.cookies.get(LOCAL_LAWYER_SESSION_COOKIE)?.value;
      const localSession = localToken
        ? await verifyLocalLawyerSessionJwt(localToken)
        : null;
      if (!localSession) {
        return NextResponse.redirect(new URL("/lawyer", request.url));
      }
    }
    if (isProtectedUserPage) {
      const userToken = request.cookies.get(LOCAL_USER_SESSION_COOKIE)?.value;
      const userSession = userToken
        ? await verifyLocalClientUserJwt(userToken)
        : null;
      if (!userSession) {
        return NextResponse.redirect(new URL("/user/login", request.url));
      }
    }
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });
  const secureCookie = isSecureRequest(request);
  const { url, anonKey } = getPublicSupabaseEnv();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, {
            ...options,
            secure: secureCookie ? options?.secure : false,
          });
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (isProtectedLawyerPage && !user) {
    return NextResponse.redirect(new URL("/lawyer", request.url));
  }

  if (isProtectedUserPage && !user) {
    const userToken = request.cookies.get(LOCAL_USER_SESSION_COOKIE)?.value;
    const userSession = userToken
      ? await verifyLocalClientUserJwt(userToken)
      : null;
    if (!userSession) {
      return NextResponse.redirect(new URL("/user/login", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
