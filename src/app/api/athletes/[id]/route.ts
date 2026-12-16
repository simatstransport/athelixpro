import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { invalidateCachedRole } from "@/lib/cache/profile-cache";
import {
  AuthorizationError,
  logAuditEvent,
  requireAdminOrCoach,
  requireUser,
} from "@/lib/permissions/guards";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const ctx = await requireUser();

    const { data: athlete, error } = await ctx.supabase
      .from("athletes")
      .select("*")
      .eq("id", id)
      .single();

    if (error || !athlete) {
      return NextResponse.json({ error: "Athlete not found" }, { status: 404 });
    }

    return NextResponse.json({ athlete });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to fetch athlete" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const ctx = await requireAdminOrCoach();
    const updates = await request.json();

    // Prevent overwriting protected audit columns
    delete updates.id;
    delete updates.created_by;
    delete updates.created_at;

    const { data: athlete, error } = await ctx.supabase
      .from("athletes")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error || !athlete) {
      return NextResponse.json(
        { error: error?.message ?? "Update failed" },
        { status: 400 }
      );
    }

    await logAuditEvent({
      supabase: ctx.supabase,
      actorId: ctx.userId,
      actorRole: ctx.profile.role,
      action: "UPDATE_ATHLETE",
      resourceTable: "athletes",
      resourceId: id,
      athleteId: id,
    });

    return NextResponse.json({ athlete });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to update athlete" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const ctx = await requireAdminOrCoach();
    const adminClient = createServiceRoleClient();

    // Fetch athlete before deleting so we also remove their auth account & profile
    const { data: athlete, error: fetchErr } = await adminClient
      .from("athletes")
      .select("id, profile_id, full_name")
      .eq("id", id)
      .single();

    if (fetchErr || !athlete) {
      return NextResponse.json({ error: "Athlete not found" }, { status: 404 });
    }

    // If coach (not super admin), verify coach assignment
    if (ctx.profile.role === "COACH") {
      const { data: rel } = await ctx.supabase
        .from("coach_athlete_relationships")
        .select("id")
        .eq("athlete_id", id)
        .eq("coach_id", ctx.userId)
        .maybeSingle();

      if (!rel) {
        return NextResponse.json(
          { error: "Forbidden: You are not assigned to this athlete." },
          { status: 403 }
        );
      }
    }

    // Delete any audit_logs rows tied to this athlete_id first
    await adminClient.from("audit_logs").delete().eq("athlete_id", id);

    // Delete athlete row (cascades measurements, diet plans, workouts, medicine logs, AI chats, etc.)
    const { error: delAthleteErr } = await adminClient
      .from("athletes")
      .delete()
      .eq("id", id);

    if (delAthleteErr) {
      return NextResponse.json(
        { error: delAthleteErr.message },
        { status: 400 }
      );
    }

    // Delete Supabase Auth user & profile so session is revoked and next login is completely fresh
    if (athlete.profile_id) {
      invalidateCachedRole(athlete.profile_id);
      await adminClient
        .from("profiles")
        .delete()
        .eq("id", athlete.profile_id);
      await adminClient.auth.admin.deleteUser(athlete.profile_id);
    }

    await logAuditEvent({
      supabase: ctx.supabase,
      actorId: ctx.userId,
      actorRole: ctx.profile.role,
      action: "DELETE_ATHLETE_AND_AUTH",
      resourceTable: "athletes",
      resourceId: id,
      metadata: {
        deleted_name: athlete.full_name,
        deleted_profile_id: athlete.profile_id,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to delete athlete" },
      { status: 500 }
    );
  }
}
