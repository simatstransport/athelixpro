import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthorizationError,
  requireAdminOrCoach,
} from "@/lib/permissions/guards";

const updateSchema = z.object({
  is_enabled: z.boolean(),
  daily_message_limit: z.coerce.number().int().min(1).max(500),
  response_style_notes: z.string().max(500).default(""),
});

export async function GET() {
  try {
    const ctx = await requireAdminOrCoach();
    const todayStart = `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;

    const [
      { data: settings },
      { count: totalMessages },
      { count: todayMessages },
      { count: errorCount },
      { data: recentQuestions },
    ] = await Promise.all([
      ctx.supabase
        .from("ai_chatbot_settings")
        .select("*")
        .limit(1)
        .maybeSingle(),
      ctx.supabase
        .from("ai_diet_messages")
        .select("id", { count: "exact", head: true })
        .eq("sender", "USER"),
      ctx.supabase
        .from("ai_diet_messages")
        .select("id", { count: "exact", head: true })
        .eq("sender", "USER")
        .gte("created_at", todayStart),
      ctx.supabase
        .from("ai_diet_messages")
        .select("id", { count: "exact", head: true })
        .eq("is_error", true),
      ctx.supabase
        .from("ai_diet_messages")
        .select("id, athlete_id, sender, message_text, is_error, created_at, athletes(full_name)")
        .eq("sender", "USER")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    return NextResponse.json({
      settings,
      stats: {
        totalMessages: totalMessages ?? 0,
        todayMessages: todayMessages ?? 0,
        errorCount: errorCount ?? 0,
      },
      recentQuestions: recentQuestions ?? [],
    });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to load AI chatbot settings" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireAdminOrCoach();
    const body = await request.json();
    const parsed = updateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { data: existing } = await ctx.supabase
      .from("ai_chatbot_settings")
      .select("id")
      .limit(1)
      .maybeSingle();

    if (!existing) {
      const { data: created } = await ctx.supabase
        .from("ai_chatbot_settings")
        .insert({
          ...parsed.data,
          updated_by: ctx.userId,
        })
        .select()
        .single();
      return NextResponse.json({ settings: created });
    }

    const { data: updated, error } = await ctx.supabase
      .from("ai_chatbot_settings")
      .update({
        ...parsed.data,
        updated_by: ctx.userId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ settings: updated });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to update AI settings" },
      { status: 500 }
    );
  }
}
