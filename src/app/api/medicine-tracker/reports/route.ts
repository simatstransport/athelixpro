import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthorizationError,
  logAuditEvent,
  requireRole,
} from "@/lib/permissions/guards";
import {
  computeWeeklyMedicineReport,
  getMondayToSundayBounds,
  type MedicineIntakeRecord,
} from "@/lib/calculations/medicine-report";

const ALLOWED_ROLES = [
  "SUPER_ADMIN",
  "COACH",
  "AUTHORIZED_HEALTHCARE_PROFESSIONAL",
] as const;

const generateReportSchema = z.object({
  athlete_id: z.string().uuid(),
  week_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  admin_remarks: z.string().default(""),
  regenerate: z.boolean().default(false),
});

export async function POST(request: Request) {
  try {
    const ctx = await requireRole([...ALLOWED_ROLES]);
    const body = await request.json();
    const parsed = generateReportSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { athlete_id, week_date, admin_remarks, regenerate } = parsed.data;
    const { weekStartDate, weekEndDate } = getMondayToSundayBounds(week_date);

    // Check existing versions for (athlete_id, weekStartDate)
    const { data: existingVersions } = await ctx.supabase
      .from("medicine_weekly_reports")
      .select("*")
      .eq("athlete_id", athlete_id)
      .eq("week_start_date", weekStartDate)
      .order("version_number", { ascending: false });

    const latestExisting = existingVersions?.[0];

    // Prevent duplicate generation unless explicitly regenerating after corrections
    if (latestExisting && !regenerate) {
      return NextResponse.json({
        report: latestExisting,
        alreadyExists: true,
      });
    }

    const { data: weekLogs } = await ctx.supabase
      .from("medicine_intake_logs")
      .select("*")
      .eq("athlete_id", athlete_id)
      .gte("intake_date", weekStartDate)
      .lte("intake_date", weekEndDate);

    const computed = computeWeeklyMedicineReport(
      weekStartDate,
      (weekLogs ?? []) as MedicineIntakeRecord[]
    );

    const nextVersion = latestExisting ? latestExisting.version_number + 1 : 1;

    if (latestExisting) {
      await ctx.supabase
        .from("medicine_weekly_reports")
        .update({ is_latest: false })
        .eq("athlete_id", athlete_id)
        .eq("week_start_date", weekStartDate);
    }

    const { data: report, error } = await ctx.supabase
      .from("medicine_weekly_reports")
      .insert({
        athlete_id,
        week_start_date: computed.weekStartDate,
        week_end_date: computed.weekEndDate,
        version_number: nextVersion,
        is_latest: true,
        total_intake_days: computed.totalIntakeDays,
        taken_count: computed.takenCount,
        missed_count: computed.missedCount,
        pending_count: computed.pendingCount,
        adherence_pct: computed.adherencePct,
        daily_history: computed.dailyHistory,
        admin_remarks,
        generated_by: ctx.userId,
        is_auto_generated: false,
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
      action: regenerate
        ? "REGENERATE_MEDICINE_WEEKLY_REPORT"
        : "GENERATE_MEDICINE_WEEKLY_REPORT",
      resourceTable: "medicine_weekly_reports",
      resourceId: report.id,
      athleteId: athlete_id,
      metadata: {
        week_start_date: weekStartDate,
        week_end_date: weekEndDate,
        version_number: nextVersion,
      },
    });

    return NextResponse.json({ report, alreadyExists: false }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to generate weekly medicine report" },
      { status: 500 }
    );
  }
}
