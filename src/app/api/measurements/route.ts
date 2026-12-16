import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthorizationError,
  requireUser,
} from "@/lib/permissions/guards";

const measurementSchema = z.object({
  athlete_id: z.string().uuid(),
  weight_kg: z.coerce.number().min(20).max(350),
  height_cm: z.coerce.number().min(50).max(260).optional().nullable(),
  body_fat_pct: z.coerce.number().min(2).max(70).optional().nullable(),
  chest_cm: z.coerce.number().optional().nullable(),
  waist_cm: z.coerce.number().optional().nullable(),
  arms_cm: z.coerce.number().optional().nullable(),
  thighs_cm: z.coerce.number().optional().nullable(),
  shoulders_cm: z.coerce.number().optional().nullable(),
  measurement_date: z.string().optional(),
  notes: z.string().default(""),
});

export async function GET(request: Request) {
  try {
    const ctx = await requireUser();
    const { searchParams } = new URL(request.url);
    const athleteId = searchParams.get("athleteId");

    let query = ctx.supabase
      .from("body_measurements")
      .select("*")
      .order("measurement_date", { ascending: true });

    if (athleteId) {
      query = query.eq("athlete_id", athleteId);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ measurements: data ?? [] });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to fetch measurements" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireUser();
    const body = await request.json();
    const parsed = measurementSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    // Append-only insert: never overwrite old measurements
    const { data: measurement, error } = await ctx.supabase
      .from("body_measurements")
      .insert({
        ...parsed.data,
        recorded_by: ctx.userId,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    // Sync latest weight to athlete profile if coach/admin
    if (ctx.profile.role !== "ATHLETE") {
      await ctx.supabase
        .from("athletes")
        .update({
          current_weight_kg: parsed.data.weight_kg,
          ...(parsed.data.height_cm ? { height_cm: parsed.data.height_cm } : {}),
        })
        .eq("id", parsed.data.athlete_id);
    }

    return NextResponse.json({ measurement }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to save measurement" },
      { status: 500 }
    );
  }
}
