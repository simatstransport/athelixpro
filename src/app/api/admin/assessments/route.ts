import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthorizationError,
  logAuditEvent,
  requireAdminOrCoach,
} from "@/lib/permissions/guards";
import {
  computeFitnessAssessment,
  computeOnboardingCompletionPct,
  getMissingFieldsForProgramme,
  type OnboardingAthleteSnapshot,
} from "@/lib/calculations/onboarding";

const actionSchema = z.object({
  athlete_id: z.string().uuid(),
  action: z.enum(["APPROVE", "REQUEST_UPDATE", "ASSIGN_COACH"]),
  notes: z.string().max(500).default(""),
  coach_id: z.string().uuid().optional(),
});

export async function GET() {
  try {
    const ctx = await requireAdminOrCoach();
    const { data: athletes, error } = await ctx.supabase
      .from("athletes")
      .select("*")
      .eq("is_archived", false)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const enriched = (athletes ?? []).map((a) => {
      const snap = a as OnboardingAthleteSnapshot;
      return {
        ...a,
        completionPct: computeOnboardingCompletionPct(snap),
        missingByProgramme: {
          DIET: getMissingFieldsForProgramme(snap, "DIET"),
          WORKOUT: getMissingFieldsForProgramme(snap, "WORKOUT"),
          PROGRESS: getMissingFieldsForProgramme(snap, "PROGRESS"),
        },
        assessment: computeFitnessAssessment(snap),
      };
    });

    return NextResponse.json({ assessments: enriched });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to fetch client assessments" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireAdminOrCoach();
    const body = await request.json();
    const parsed = actionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { athlete_id, action, notes, coach_id } = parsed.data;

    if (action === "ASSIGN_COACH" && coach_id) {
      await ctx.supabase.from("coach_athlete_relationships").upsert(
        {
          coach_id,
          athlete_id,
          is_primary: true,
        },
        { onConflict: "coach_id,athlete_id" }
      );
      return NextResponse.json({ ok: true });
    }

    const updatePayload =
      action === "APPROVE"
        ? {
            assessment_status: "APPROVED",
            assessment_approved_by: ctx.userId,
            assessment_approved_at: new Date().toISOString(),
            admin_update_request_notes: notes,
          }
        : {
            assessment_status: "UPDATE_REQUESTED",
            admin_update_request_notes:
              notes || "Please update your missing profile measurements.",
          };

    const { data: updated, error } = await ctx.supabase
      .from("athletes")
      .update(updatePayload)
      .eq("id", athlete_id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await logAuditEvent({
      supabase: ctx.supabase,
      actorId: ctx.userId,
      actorRole: ctx.profile.role,
      action:
        action === "APPROVE"
          ? "APPROVE_CLIENT_ASSESSMENT"
          : "REQUEST_CLIENT_PROFILE_UPDATE",
      resourceTable: "athletes",
      resourceId: athlete_id,
      athleteId: athlete_id,
      metadata: { notes },
    });

    return NextResponse.json({ athlete: updated });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to update client assessment" },
      { status: 500 }
    );
  }
}
