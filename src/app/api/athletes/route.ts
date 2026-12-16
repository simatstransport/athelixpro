import { NextResponse } from "next/server";
import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import {
  AuthorizationError,
  logAuditEvent,
  requireAdminOrCoach,
  requireUser,
} from "@/lib/permissions/guards";

const createAthleteSchema = z.object({
  full_name: z.string().min(2).max(120),
  date_of_birth: z.string().optional().nullable(),
  sex: z
    .enum(["MALE", "FEMALE", "OTHER", "PREFER_NOT_TO_SAY"])
    .optional()
    .nullable(),
  height_cm: z.coerce.number().min(50).max(260).optional().nullable(),
  current_weight_kg: z.coerce.number().min(20).max(350).optional().nullable(),
  fitness_experience: z
    .enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"])
    .default("BEGINNER"),
  activity_level: z
    .enum(["SEDENTARY", "LIGHT", "MODERATE", "ACTIVE", "VERY_ACTIVE"])
    .default("MODERATE"),
  fitness_goal: z
    .enum([
      "MUSCLE_HYPERTROPHY",
      "FAT_LOSS",
      "STRENGTH_DEVELOPMENT",
      "LEAN_MUSCLE_DEVELOPMENT",
      "GENERAL_FITNESS",
      "ENDURANCE",
      "ATHLETIC_PERFORMANCE",
      "MAINTENANCE",
    ])
    .default("GENERAL_FITNESS"),
  food_preference: z
    .enum(["VEGETARIAN", "NON_VEGETARIAN", "EGGETARIAN"])
    .default("NON_VEGETARIAN"),
  allow_eggs: z.boolean().default(true),
  allow_dairy: z.boolean().default(true),
  food_allergies: z.string().default(""),
  food_restrictions: z.string().default(""),
  daily_food_budget_inr: z.coerce.number().min(50).default(250),
  budget_tier: z.enum(["ECONOMICAL", "MODERATE", "FLEXIBLE"]).default("MODERATE"),
  contact_phone: z.string().default(""),
  contact_email: z.string().default(""),
  emergency_contact_name: z.string().default(""),
  emergency_contact_phone: z.string().default(""),
  injuries_restrictions: z.string().default(""),
  training_days_per_week: z.coerce.number().int().min(1).max(7).default(5),
  session_duration_min: z.coerce.number().int().min(15).max(180).default(60),
  profile_id: z.string().uuid().optional().nullable(),
});

export async function GET() {
  try {
    const ctx = await requireUser();

    // Auto-sync any ATHLETE profiles that signed in via Google before having an athlete row
    if (ctx.profile.role === "SUPER_ADMIN") {
      try {
        const adminClient = createServiceRoleClient();
        const [{ data: athleteProfiles }, { data: existingAthletes }] =
          await Promise.all([
            adminClient
              .from("profiles")
              .select("id, email, full_name")
              .eq("role", "ATHLETE")
              .eq("is_active", true),
            adminClient.from("athletes").select("profile_id"),
          ]);

        const linkedIds = new Set(
          (existingAthletes ?? [])
            .map((a) => a.profile_id)
            .filter(Boolean)
        );
        const missing = (athleteProfiles ?? []).filter(
          (p) => !linkedIds.has(p.id)
        );

        if (missing.length > 0) {
          await adminClient.from("athletes").insert(
            missing.map((p) => ({
              profile_id: p.id,
              full_name: p.full_name || p.email.split("@")[0] || "Athlete",
              contact_email: p.email,
            }))
          );
        }
      } catch {
        // Ignore if service role unavailable
      }
    }

    const { data, error } = await ctx.supabase
      .from("athletes")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ athletes: data ?? [] });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to fetch athletes" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAdminOrCoach();
    const body = await request.json();
    const parsed = createAthleteSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    // Auto-link profile_id if a Google user with matching contact_email already exists
    let resolvedProfileId = parsed.data.profile_id ?? null;
    if (!resolvedProfileId && parsed.data.contact_email) {
      try {
        const adminClient = createServiceRoleClient();
        const { data: matchedProfile } = await adminClient
          .from("profiles")
          .select("id")
          .eq("email", parsed.data.contact_email.trim().toLowerCase())
          .eq("role", "ATHLETE")
          .maybeSingle();
        if (matchedProfile) {
          resolvedProfileId = matchedProfile.id;
        }
      } catch {
        // Ignore if service role unavailable
      }
    }

    const { data: athlete, error } = await ctx.supabase
      .from("athletes")
      .insert({
        ...parsed.data,
        profile_id: resolvedProfileId,
        created_by: ctx.userId,
      })
      .select()
      .single();

    if (error || !athlete) {
      return NextResponse.json(
        { error: error?.message ?? "Insert failed" },
        { status: 400 }
      );
    }

    // Link coach relationship automatically
    await ctx.supabase.from("coach_athlete_relationships").insert({
      coach_id: ctx.userId,
      athlete_id: athlete.id,
      is_primary: true,
      medical_access_granted: false,
    });

    // Record initial body measurement if weight provided
    if (parsed.data.current_weight_kg) {
      await ctx.supabase.from("body_measurements").insert({
        athlete_id: athlete.id,
        weight_kg: parsed.data.current_weight_kg,
        height_cm: parsed.data.height_cm ?? null,
        notes: "Initial onboarding measurement",
        recorded_by: ctx.userId,
      });
    }

    await logAuditEvent({
      supabase: ctx.supabase,
      actorId: ctx.userId,
      actorRole: ctx.profile.role,
      action: "CREATE_ATHLETE",
      resourceTable: "athletes",
      resourceId: athlete.id,
      athleteId: athlete.id,
    });

    return NextResponse.json({ athlete }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to create athlete" },
      { status: 500 }
    );
  }
}
