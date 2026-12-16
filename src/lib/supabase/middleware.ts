import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getCachedRole, setCachedRole } from "@/lib/cache/profile-cache";
import type { UserRole } from "@/types/database";

const ADMIN_ROLES: UserRole[] = [
  "SUPER_ADMIN",
  "COACH",
  "AUTHORIZED_HEALTHCARE_PROFESSIONAL",
];

function buildRedirectUrl(request: NextRequest, path: string): URL {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") ?? "https";
  if (forwardedHost && !forwardedHost.startsWith("localhost")) {
    return new URL(path, `${forwardedProto}://${forwardedHost}`);
  }
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
  if (appUrl && !appUrl.includes("localhost")) {
    return new URL(path, appUrl);
  }
  const url = request.nextUrl.clone();
  const [pathnameOnly, query] = path.split("?");
  url.pathname = pathnameOnly;
  url.search = query ? `?${query}` : "";
  return url;
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isAdminRoute = pathname.startsWith("/admin");
  const isClientRoute = pathname.startsWith("/client");
  const isLoginRoute = pathname === "/login" || pathname === "/";

  if (!user && (isAdminRoute || isClientRoute)) {
    return NextResponse.redirect(
      buildRedirectUrl(request, `/login?next=${encodeURIComponent(pathname)}`)
    );
  }

  if (user && (isAdminRoute || isClientRoute || isLoginRoute)) {
    let cached = getCachedRole(user.id);
    if (!cached) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", user.id)
        .single();

      cached = {
        role: (profile?.role as UserRole | undefined) ?? "ATHLETE",
        isActive: profile?.is_active ?? true,
      };
      setCachedRole(user.id, cached.role, cached.isActive);
    }

    const { role, isActive } = cached;

    if (!isActive && !isLoginRoute) {
      return NextResponse.redirect(
        buildRedirectUrl(request, "/login?error=account_disabled")
      );
    }

    if (isLoginRoute) {
      return NextResponse.redirect(
        buildRedirectUrl(
          request,
          ADMIN_ROLES.includes(role) ? "/admin/dashboard" : "/client/dashboard"
        )
      );
    }

    if (isAdminRoute && !ADMIN_ROLES.includes(role)) {
      return NextResponse.redirect(buildRedirectUrl(request, "/client/dashboard"));
    }

    if (isClientRoute && role !== "ATHLETE") {
      return NextResponse.redirect(buildRedirectUrl(request, "/admin/dashboard"));
    }
  }

  return supabaseResponse;
}
