import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/database";

const ADMIN_ROLES: UserRole[] = [
  "SUPER_ADMIN",
  "COACH",
  "AUTHORIZED_HEALTHCARE_PROFESSIONAL",
];

function resolvePublicOrigin(request: Request): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") ?? "https";
  if (forwardedHost && !forwardedHost.startsWith("localhost")) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
  if (appUrl && !appUrl.includes("localhost")) {
    return appUrl;
  }
  return new URL(request.url).origin;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const origin = resolvePublicOrigin(request);
  const code = searchParams.get("code");
  const next = searchParams.get("next");

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=missing_oauth_code`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    return NextResponse.redirect(`${origin}/login?error=oauth_exchange_failed`);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", data.user.id)
    .single();

  if (profile && !profile.is_active) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/login?error=account_disabled`);
  }

  const role = (profile?.role as UserRole | undefined) ?? "ATHLETE";

  await supabase.from("audit_logs").insert({
    actor_profile_id: data.user.id,
    actor_role: role,
    action: "AUTH_GOOGLE_LOGIN",
    resource_table: "profiles",
    resource_id: data.user.id,
    metadata: { provider: "google" },
  });

  const defaultDestination = ADMIN_ROLES.includes(role)
    ? "/admin/dashboard"
    : "/client/dashboard";

  const safeNext =
    next && next.startsWith("/") && !next.startsWith("//")
      ? next
      : defaultDestination;

  // Enforce role boundary even if `next` was tampered with
  if (safeNext.startsWith("/admin") && !ADMIN_ROLES.includes(role)) {
    return NextResponse.redirect(`${origin}/client/dashboard`);
  }
  if (safeNext.startsWith("/client") && role !== "ATHLETE") {
    return NextResponse.redirect(`${origin}/admin/dashboard`);
  }

  return NextResponse.redirect(`${origin}${safeNext}`);
}
