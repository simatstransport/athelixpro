import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import {
  getCachedProfile,
  setCachedProfile,
} from "@/lib/cache/profile-cache";
import type { Profile, UserRole } from "@/types/database";

export interface AuthenticatedContext {
  userId: string;
  profile: Profile;
  supabase: Awaited<ReturnType<typeof createClient>>;
}

export class AuthorizationError extends Error {
  status: number;
  constructor(message: string, status = 403) {
    super(message);
    this.name = "AuthorizationError";
    this.status = status;
  }
}

/**
 * Retrieves the current authenticated user and their server-verified profile/role.
 * Deduplicated per-request via React cache() and uses a 30s server TTL cache for profiles.
 */
export const requireUser = cache(async (): Promise<AuthenticatedContext> => {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new AuthorizationError("Unauthorized: Authentication required.", 401);
  }

  let profile = getCachedProfile(user.id);

  if (!profile) {
    const { data: dbProfile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (profileError || !dbProfile) {
      throw new AuthorizationError("Unauthorized: Profile not found.", 401);
    }
    profile = dbProfile as Profile;
    setCachedProfile(profile);
  }

  if (!profile.is_active) {
    throw new AuthorizationError("Forbidden: Account is deactivated.", 403);
  }

  return {
    userId: user.id,
    profile,
    supabase,
  };
});

export async function requireRole(
  allowedRoles: UserRole[]
): Promise<AuthenticatedContext> {
  const ctx = await requireUser();
  if (!allowedRoles.includes(ctx.profile.role)) {
    throw new AuthorizationError(
      `Forbidden: Requires one of roles [${allowedRoles.join(", ")}].`,
      403
    );
  }
  return ctx;
}

export async function requireAdminOrCoach(): Promise<AuthenticatedContext> {
  return requireRole(["SUPER_ADMIN", "COACH"]);
}

/**
 * Strict server-side medical access check.
 * Ordinary ATHLETE accounts are ALWAYS rejected (403), even for their own athlete_id.
 */
export async function requireMedicalAccess(
  athleteId: string
): Promise<AuthenticatedContext> {
  const ctx = await requireUser();

  if (ctx.profile.role === "ATHLETE") {
    throw new AuthorizationError(
      "Forbidden: Athletes are not permitted to access restricted medical records.",
      403
    );
  }

  if (ctx.profile.role === "SUPER_ADMIN") {
    return ctx;
  }

  // Verify active MEDICAL_RECORDS consent
  const { data: consent } = await ctx.supabase
    .from("athlete_consents")
    .select("granted, revoked_at")
    .eq("athlete_id", athleteId)
    .eq("consent_type", "MEDICAL_RECORDS")
    .single();

  if (!consent || !consent.granted || consent.revoked_at) {
    throw new AuthorizationError(
      "Forbidden: Explicit active medical consent is required for this athlete.",
      403
    );
  }

  if (ctx.profile.role === "AUTHORIZED_HEALTHCARE_PROFESSIONAL") {
    return ctx;
  }

  if (ctx.profile.role === "COACH") {
    const { data: rel } = await ctx.supabase
      .from("coach_athlete_relationships")
      .select("medical_access_granted")
      .eq("athlete_id", athleteId)
      .eq("coach_id", ctx.userId)
      .single();

    if (!rel?.medical_access_granted) {
      throw new AuthorizationError(
        "Forbidden: Coach does not have explicit medical access permission for this athlete.",
        403
      );
    }
    return ctx;
  }

  throw new AuthorizationError("Forbidden: Insufficient permissions.", 403);
}

export async function logAuditEvent(params: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  actorId: string;
  actorRole: UserRole;
  action: string;
  resourceTable: string;
  resourceId?: string | null;
  athleteId?: string | null;
  metadata?: Record<string, unknown>;
}) {
  await params.supabase.from("audit_logs").insert({
    actor_profile_id: params.actorId,
    actor_role: params.actorRole,
    action: params.action,
    resource_table: params.resourceTable,
    resource_id: params.resourceId ?? null,
    athlete_id: params.athleteId ?? null,
    metadata: params.metadata ?? {},
  });
}
