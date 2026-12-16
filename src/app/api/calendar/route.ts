import { NextResponse } from "next/server";
import {
  AuthorizationError,
  requireAdminOrCoach,
  requireUser,
} from "@/lib/permissions/guards";

export async function GET() {
  try {
    const ctx = await requireUser();
    const { data, error } = await ctx.supabase
      .from("appointments")
      .select("*, athletes(full_name)")
      .order("scheduled_at", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    // Extra defense-in-depth: strip sensitive medical fields for ATHLETE
    const sanitized = (data ?? []).filter((apt) => {
      if (
        ctx.profile.role === "ATHLETE" &&
        (apt.is_sensitive_medical ||
          apt.appointment_type === "CLINICIAN_MEDICATION")
      ) {
        return false;
      }
      return true;
    });

    return NextResponse.json({ appointments: sanitized });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to fetch appointments" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAdminOrCoach();
    const body = await request.json();

    const isSensitive =
      body.appointment_type === "CLINICIAN_MEDICATION" ||
      Boolean(body.is_sensitive_medical);

    const { data, error } = await ctx.supabase
      .from("appointments")
      .insert({
        athlete_id: body.athlete_id,
        created_by: ctx.userId,
        title: body.title,
        appointment_type: body.appointment_type ?? "WORKOUT",
        scheduled_at: body.scheduled_at,
        duration_min: Number(body.duration_min ?? 30),
        is_sensitive_medical: isSensitive,
        public_summary: isSensitive ? "Scheduled Check-in" : body.title,
        private_notes: body.private_notes ?? "",
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ appointment: data }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to create appointment" },
      { status: 500 }
    );
  }
}
