import { NextResponse } from "next/server";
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
