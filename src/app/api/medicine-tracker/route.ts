import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthorizationError,
  logAuditEvent,
  requireRole,
} from "@/lib/permissions/guards";
import {
  computeWeeklyMedicineReport,
  getPreviousCompletedWeekBounds,
  type MedicineIntakeRecord,
} from "@/lib/calculations/medicine-report";

const autoCheckedWeeks = new Set<string>();

const ALLOWED_ROLES = [
  "SUPER_ADMIN",
  "COACH",
  "AUTHORIZED_HEALTHCARE_PROFESSIONAL",
] as const;

const markIntakeSchema = z.object({
  athlete_id: z.string().uuid(),
  intake_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  intake_time: z.string().default("09:00"),
  status: z.enum(["TAKEN", "MISSED", "PENDING"]),
  notes: z.string().default(""),
});

export async function GET(request: Request) {
  try {
    const ctx = await requireRole([...ALLOWED_ROLES]);
    const { searchParams } = new URL(request.url);
    const athleteId = searchParams.get("athleteId");

    if (!athleteId) {
      return NextResponse.json({ logs: [], reports: [] });
    }

    // Auto-generate previous completed Monday-Sunday weekly report if missing (no duplicates)
    const todayIso = new Date().toISOString().slice(0, 10);
    const prevWeek = getPreviousCompletedWeekBounds(todayIso);
    const cacheKey = `${athleteId}:${prevWeek.weekStartDate}`;

    if (!autoCheckedWeeks.has(cacheKey)) {
      autoCheckedWeeks.add(cacheKey);
      const { data: existingPrevReport } = await ctx.supabase
        .from("medicine_weekly_reports")
        .select("id")
        .eq("athlete_id", athleteId)
        .eq("week_start_date", prevWeek.weekStartDate)
        .limit(1)
        .maybeSingle();

      if (!existingPrevReport) {
        const { data: prevLogs } = await ctx.supabase
          .from("medicine_intake_logs")
          .select("*")
          .eq("athlete_id", athleteId)
          .gte("intake_date", prevWeek.weekStartDate)
          .lte("intake_date", prevWeek.weekEndDate);

        if (prevLogs && prevLogs.length > 0) {
          const computed = computeWeeklyMedicineReport(
            prevWeek.weekStartDate,
            prevLogs as MedicineIntakeRecord[]
          );
          await ctx.supabase.from("medicine_weekly_reports").insert({
            athlete_id: athleteId,
            week_start_date: computed.weekStartDate,
            week_end_date: computed.weekEndDate,
            version_number: 1,
            is_latest: true,
            total_intake_days: computed.totalIntakeDays,
            taken_count: computed.takenCount,
            missed_count: computed.missedCount,
            pending_count: computed.pendingCount,
            adherence_pct: computed.adherencePct,
            daily_history: computed.dailyHistory,
            admin_remarks: "Auto-generated after week completion",
            generated_by: ctx.userId,
            is_auto_generated: true,
          });
        }
      }
    }

    const [{ data: logs, error: logsErr }, { data: reports, error: repErr }] =
      await Promise.all([
        ctx.supabase
          .from("medicine_intake_logs")
          .select("*")
          .eq("athlete_id", athleteId)
          .order("intake_date", { ascending: false }),
        ctx.supabase
          .from("medicine_weekly_reports")
          .select("*")
          .eq("athlete_id", athleteId)
          .order("week_start_date", { ascending: false })
          .order("version_number", { ascending: false }),
      ]);

    if (logsErr || repErr) {
      return NextResponse.json(
        { error: logsErr?.message ?? repErr?.message },
        { status: 400 }
      );
    }

    return NextResponse.json({
      logs: logs ?? [],
      reports: reports ?? [],
    });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to load medicine tracker data" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireRole([...ALLOWED_ROLES]);
    const body = await request.json();
    const parsed = markIntakeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { athlete_id, intake_date, intake_time, status, notes } = parsed.data;

    // Check if an entry already exists for (athlete_id, intake_date) to prevent duplicates
    const { data: existing } = await ctx.supabase
      .from("medicine_intake_logs")
      .select("id, status")
      .eq("athlete_id", athlete_id)
      .eq("intake_date", intake_date)
      .maybeSingle();

    if (existing) {
      const { data: updated, error } = await ctx.supabase
        .from("medicine_intake_logs")
        .update({
          intake_time,
          status,
          notes,
          updated_by: ctx.userId,
        })
        .eq("id", existing.id)
        .select()
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      await logAuditEvent({
        supabase: ctx.supabase,
        actorId: ctx.userId,
        actorRole: ctx.profile.role,
        action: "CORRECT_MEDICINE_INTAKE",
        resourceTable: "medicine_intake_logs",
        resourceId: updated.id,
        athleteId: athlete_id,
        metadata: {
          intake_date,
          previous_status: existing.status,
          new_status: status,
        },
      });

      return NextResponse.json({ log: updated, corrected: true });
    }

    const { data: created, error } = await ctx.supabase
      .from("medicine_intake_logs")
      .insert({
        athlete_id,
        intake_date,
        intake_time,
        status,
        notes,
        admin_id: ctx.userId,
        updated_by: ctx.userId,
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
      action: "MARK_MEDICINE_INTAKE",
      resourceTable: "medicine_intake_logs",
      resourceId: created.id,
      athleteId: athlete_id,
      metadata: { intake_date, status },
    });

    return NextResponse.json({ log: created, corrected: false }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to save medicine intake log" },
      { status: 500 }
    );
  }
}
