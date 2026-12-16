import { NextResponse } from "next/server";
import {
  AuthorizationError,
  logAuditEvent,
  requireRole,
} from "@/lib/permissions/guards";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { invalidateCachedRole } from "@/lib/cache/profile-cache";

export async function GET() {
  try {
    const ctx = await requireRole(["SUPER_ADMIN"]);
    const [{ data: profiles }, { data: auditLogs }] = await Promise.all([
      ctx.supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false }),
      ctx.supabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    return NextResponse.json({
      profiles: profiles ?? [],
      auditLogs: auditLogs ?? [],
    });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to load admin settings" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireRole(["SUPER_ADMIN"]);
    const body = await request.json();

    const adminClient = createServiceRoleClient();
    const { data: updated, error } = await adminClient
      .from("profiles")
      .update({
        role: body.role,
        is_active: body.is_active,
      })
      .eq("id", body.profileId)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    invalidateCachedRole(body.profileId);

    await logAuditEvent({
      supabase: ctx.supabase,
      actorId: ctx.userId,
      actorRole: ctx.profile.role,
      action: "UPDATE_USER_ROLE",
      resourceTable: "profiles",
      resourceId: body.profileId,
      metadata: { newRole: body.role, isActive: body.is_active },
    });

    return NextResponse.json({ profile: updated });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to update user role" },
      { status: 500 }
    );
  }
}
