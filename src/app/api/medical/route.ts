import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthorizationError,
  logAuditEvent,
  requireMedicalAccess,
  requireUser,
} from "@/lib/permissions/guards";

const medicationSchema = z.object({
  athlete_id: z.string().uuid(),
  medication_name: z.string().min(1),
  brand_name: z.string().default(""),
  compound_name: z.string().default(""),
  prescribed_quantity: z.string().min(1),
  prescribed_unit: z.string().default("mL"),
  prescribing_doctor: z.string().min(2),
  clinician_directions: z.string().min(2),
});

const adminLogSchema = z.object({
  action: z.literal("LOG_ADMINISTRATION"),
  medication_record_id: z.string().uuid(),
  athlete_id: z.string().uuid(),
  administered_quantity_ml: z.coerce.number().min(0),
  administered_unit: z.string().default("mL"),
  administration_date: z.string(),
  administration_time: z.string(),
  administration_notes: z.string().default(""),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const athleteId = searchParams.get("athleteId");

    if (!athleteId) {
      const ctx = await requireUser();
      if (ctx.profile.role === "ATHLETE") {
        return NextResponse.json(
          { error: "Forbidden: Medical records are restricted." },
          { status: 403 }
        );
      }
      return NextResponse.json({
        prescriptions: [],
        medications: [],
        administrationLogs: [],
      });
    }

    const ctx = await requireMedicalAccess(athleteId);

    const [{ data: prescriptions }, { data: medications }, { data: adminLogs }] =
      await Promise.all([
        ctx.supabase
          .from("prescriptions")
          .select("*")
          .eq("athlete_id", athleteId)
          .order("issued_date", { ascending: false }),
        ctx.supabase
          .from("medication_records")
          .select("*")
          .eq("athlete_id", athleteId)
          .order("created_at", { ascending: false }),
        ctx.supabase
          .from("medication_administration_logs")
          .select("*")
          .eq("athlete_id", athleteId)
          .order("administration_date", { ascending: false }),
      ]);

    await logAuditEvent({
      supabase: ctx.supabase,
      actorId: ctx.userId,
      actorRole: ctx.profile.role,
      action: "VIEW_RESTRICTED_MEDICAL_RECORDS",
      resourceTable: "medication_records",
      athleteId,
    });

    return NextResponse.json({
      prescriptions: prescriptions ?? [],
      medications: medications ?? [],
      administrationLogs: adminLogs ?? [],
    });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to fetch medical records" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const athleteId = body.athlete_id;

    if (!athleteId) {
      return NextResponse.json(
        { error: "athlete_id is required" },
        { status: 400 }
      );
    }

    const ctx = await requireMedicalAccess(athleteId);

    if (
      ctx.profile.role !== "SUPER_ADMIN" &&
      ctx.profile.role !== "AUTHORIZED_HEALTHCARE_PROFESSIONAL"
    ) {
      return NextResponse.json(
        {
          error:
            "Forbidden: Only SUPER_ADMIN or AUTHORIZED_HEALTHCARE_PROFESSIONAL can write clinical medication records.",
        },
        { status: 403 }
      );
    }

    if (body.action === "LOG_ADMINISTRATION") {
      const parsed = adminLogSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid administration log payload" },
          { status: 400 }
        );
      }

      const { data: log, error } = await ctx.supabase
        .from("medication_administration_logs")
        .insert({
          medication_record_id: parsed.data.medication_record_id,
          athlete_id: parsed.data.athlete_id,
          administered_quantity_ml: parsed.data.administered_quantity_ml,
          administered_unit: parsed.data.administered_unit,
          administration_date: parsed.data.administration_date,
          administration_time: parsed.data.administration_time,
          administration_notes: parsed.data.administration_notes,
          recorded_by: ctx.userId,
        })
        .select()
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      await logAuditEvent({
        supabase: ctx.supabase,
        actorId: ctx.userId,
        actorRole: ctx.profile.role,
        action: "LOG_MEDICATION_ADMINISTRATION",
        resourceTable: "medication_administration_logs",
        resourceId: log.id,
        athleteId,
      });

      return NextResponse.json({ log }, { status: 201 });
    }

    const parsed = medicationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid medication record payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { data: record, error } = await ctx.supabase
      .from("medication_records")
      .insert({
        ...parsed.data,
        created_by: ctx.userId,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await logAuditEvent({
      supabase: ctx.supabase,
      actorId: ctx.userId,
      actorRole: ctx.profile.role,
      action: "CREATE_MEDICATION_RECORD",
      resourceTable: "medication_records",
      resourceId: record.id,
      athleteId,
    });

    return NextResponse.json({ record }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to save medical record" },
      { status: 500 }
    );
  }
}
