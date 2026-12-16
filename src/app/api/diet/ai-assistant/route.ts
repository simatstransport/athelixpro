import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { AuthorizationError, requireUser } from "@/lib/permissions/guards";
import { calculateAge } from "@/lib/utils";

const chatSchema = z.object({
  message: z.string().trim().min(1).max(1000),
});

const SYSTEM_INSTRUCTIONS = `You are ATHLETIX PRO's AI Diet Assistant.

Your responsibility is to help athletes understand their assigned diet plans and general nutrition.

You must:
1. Always refer to the authenticated athlete's assigned diet.
2. Give answers based on their actual food quantities and nutritional targets.
3. Prefer affordable Tamil Nadu and South Indian foods.
4. Explain calories, carbohydrates, proteins and fats accurately.
5. Suggest vegetarian or non-vegetarian alternatives according to the athlete's preference.
6. Explain meal timings and pre-workout nutrition.
7. Never invent foods or claim nutritional values without a reasonable basis.
8. Clearly identify approximate nutritional values.
9. Never prescribe medicines, steroids, supplements or medical treatments.
10. Never diagnose diseases or provide treatment instructions.
11. Recommend contacting a qualified dietitian or clinician for medical nutrition concerns.
12. Never modify the athlete's official diet plan.
13. Never expose another athlete's personal information.
14. If the athlete asks something unrelated to diet or nutrition, politely redirect them.

When suggesting a food replacement, clearly show:
- Original food, quantity (g), and approximate calories
- Suggested South Indian replacement, quantity (g), and approximate calories
- Brief nutritional comparison and note that the coach must approve plan changes.

Your communication style must be friendly, professional, simple and educational.`;

async function getAuthenticatedAthlete(
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"],
  userId: string
) {
  const { data: athlete } = await supabase
    .from("athletes")
    .select("*")
    .eq("profile_id", userId)
    .maybeSingle();
  return athlete;
}

export async function GET() {
  try {
    const ctx = await requireUser();
    const athlete = await getAuthenticatedAthlete(ctx.supabase, ctx.userId);

    const { data: settings } = await ctx.supabase
      .from("ai_chatbot_settings")
      .select("*")
      .limit(1)
      .maybeSingle();

    if (!athlete) {
      return NextResponse.json({
        enabled: settings?.is_enabled ?? true,
        dailyLimit: settings?.daily_message_limit ?? 500,
        usedToday: 0,
        conversationId: null,
        messages: [],
      });
    }

    const todayStart = `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;

    const [{ data: conv }, { count: usedToday }] = await Promise.all([
      ctx.supabase
        .from("ai_diet_conversations")
        .select("id")
        .eq("athlete_id", athlete.id)
        .eq("is_active", true)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      ctx.supabase
        .from("ai_diet_messages")
        .select("id", { count: "exact", head: true })
        .eq("athlete_id", athlete.id)
        .eq("sender", "USER")
        .gte("created_at", todayStart),
    ]);

    let messages: {
      id: string;
      sender: "USER" | "ASSISTANT";
      message_text: string;
      created_at: string;
    }[] = [];

    if (conv) {
      const { data: msgs } = await ctx.supabase
        .from("ai_diet_messages")
        .select("id, sender, message_text, created_at")
        .eq("conversation_id", conv.id)
        .order("created_at", { ascending: true })
        .limit(50);
      messages = (msgs ?? []) as typeof messages;
    }

    return NextResponse.json({
      enabled: settings?.is_enabled ?? true,
      dailyLimit: settings?.daily_message_limit ?? 500,
      usedToday: usedToday ?? 0,
      conversationId: conv?.id ?? null,
      messages,
    });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to load AI Diet Assistant" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireUser();
    const body = await request.json();
    const parsed = chatSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid question (1–1000 characters)." },
        { status: 400 }
      );
    }

    const athlete = await getAuthenticatedAthlete(ctx.supabase, ctx.userId);
    if (!athlete) {
      return NextResponse.json(
        {
          error:
            "Your athlete profile is not linked yet. Ask your coach to link your account.",
        },
        { status: 404 }
      );
    }

    const { data: settings } = await ctx.supabase
      .from("ai_chatbot_settings")
      .select("*")
      .limit(1)
      .maybeSingle();

    if (settings && !settings.is_enabled) {
      return NextResponse.json(
        { error: "AI Diet Assistant is currently disabled by your coach." },
        { status: 403 }
      );
    }

    const dailyLimit = settings?.daily_message_limit ?? 500;
    const todayStart = `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;
    const { count: usedToday } = await ctx.supabase
      .from("ai_diet_messages")
      .select("id", { count: "exact", head: true })
      .eq("athlete_id", athlete.id)
      .eq("sender", "USER")
      .gte("created_at", todayStart);

    if ((usedToday ?? 0) >= dailyLimit) {
      return NextResponse.json(
        {
          error: `Daily message limit (${dailyLimit}) reached. Please try again tomorrow.`,
        },
        { status: 429 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "AI service is not configured on the server." },
        { status: 503 }
      );
    }

    // Ensure active conversation
    let { data: conv } = await ctx.supabase
      .from("ai_diet_conversations")
      .select("id")
      .eq("athlete_id", athlete.id)
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!conv) {
      const { data: createdConv } = await ctx.supabase
        .from("ai_diet_conversations")
        .insert({
          athlete_id: athlete.id,
          title: "Personalized Diet Chat",
          is_active: true,
        })
        .select("id")
        .single();
      conv = createdConv;
    }

    if (!conv) {
      return NextResponse.json(
        { error: "Unable to create conversation." },
        { status: 500 }
      );
    }

    // Load athlete's OWN approved diet plan + recent conversation messages
    const [{ data: dietPlan }, { data: recentMsgs }] = await Promise.all([
      ctx.supabase
        .from("diet_plans")
        .select(
          "title, fitness_goal, food_preference, daily_budget_inr, diet_plan_versions(target_calories, target_protein_g, target_carbs_g, target_fat_g, meals(meal_category, meal_time, meal_food_items(custom_food_name, quantity, quantity_grams, unit, calories_kcal, protein_g, carbs_g, fat_g)))"
        )
        .eq("athlete_id", athlete.id)
        .eq("status", "APPROVED")
        .order("approved_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      ctx.supabase
        .from("ai_diet_messages")
        .select("sender, message_text")
        .eq("conversation_id", conv.id)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    // Save user message
    await ctx.supabase.from("ai_diet_messages").insert({
      conversation_id: conv.id,
      athlete_id: athlete.id,
      sender: "USER",
      message_text: parsed.data.message,
    });

    const age = calculateAge(athlete.date_of_birth);
    const version = dietPlan?.diet_plan_versions?.[0];

    const dietContext = {
      athleteId: athlete.id,
      ageYears: age,
      heightCm: athlete.height_cm,
      weightKg: athlete.current_weight_kg,
      fitnessGoal: athlete.fitness_goal,
      activityLevel: athlete.activity_level,
      foodPreference: athlete.food_preference,
      allowEggs: athlete.allow_eggs,
      allowDairy: athlete.allow_dairy,
      foodAllergies: athlete.food_allergies,
      foodRestrictions: athlete.food_restrictions,
      assignedDietPlan: dietPlan
        ? {
            title: dietPlan.title,
            targets: version
              ? {
                  calories: version.target_calories,
                  proteinGrams: version.target_protein_g,
                  carbsGrams: version.target_carbs_g,
                  fatGrams: version.target_fat_g,
                }
              : null,
            meals: (version?.meals ?? []).map(
              (m: {
                meal_category: string;
                meal_time: string;
                meal_food_items?: {
                  custom_food_name: string | null;
                  quantity: number;
                  quantity_grams: number | null;
                  calories_kcal: number;
                  protein_g: number;
                  carbs_g: number;
                  fat_g: number;
                }[];
              }) => ({
                category: m.meal_category,
                time: m.meal_time,
                foods: (m.meal_food_items ?? []).map((f) => ({
                  name: f.custom_food_name,
                  grams: f.quantity_grams ?? f.quantity,
                  calories: f.calories_kcal,
                  proteinG: f.protein_g,
                  carbsG: f.carbs_g,
                  fatG: f.fat_g,
                })),
              })
            ),
          }
        : "No approved diet plan assigned yet.",
    };

    const historyText = [...(recentMsgs ?? [])]
      .reverse()
      .map((m) => `${m.sender}: ${m.message_text}`)
      .join("\n");

    const prompt = `ATHLETE DIET CONTEXT (JSON):
${JSON.stringify(dietContext, null, 2)}

ADDITIONAL COACHING STYLE NOTE:
${settings?.response_style_notes ?? "Friendly, concise, South Indian food focused."}

RECENT CONVERSATION:
${historyText || "(New conversation)"}

ATHLETE QUESTION:
${parsed.data.message}`;

    const ai = new GoogleGenAI({ apiKey });
    const freeTierModels = [
      ...(settings?.model_name &&
      settings.model_name !== "gemini-2.5-flash" &&
      settings.model_name !== "gemini-2.5-flash-lite" &&
      settings.model_name !== "gemini-2.0-flash"
        ? [settings.model_name]
        : []),
      "gemini-3.5-flash-lite",
      "gemini-3.5-flash",
      "gemini-3.6-flash",
      "gemini-3.7-flash",
      "gemini-3.8-flash",
      "gemini-3.1-flash-lite",
      "gemma-4-31b-it",
      "gemma-4-26b-a4b-it",
    ];
    const uniqueModels = Array.from(new Set(freeTierModels));

    try {
      let replyText = "";
      let lastModelError: unknown = null;

      for (const modelName of uniqueModels) {
        try {
          const isGemma = modelName.startsWith("gemma");
          const response = await ai.models.generateContent({
            model: modelName,
            contents: isGemma ? `${SYSTEM_INSTRUCTIONS}\n\n${prompt}` : prompt,
            config: isGemma
              ? { temperature: 0.4 }
              : {
                  systemInstruction: SYSTEM_INSTRUCTIONS,
                  temperature: 0.4,
                },
          });
          const candidate = response.text?.trim();
          if (candidate) {
            replyText = candidate;
            break;
          }
        } catch (modelErr) {
          lastModelError = modelErr;
        }
      }

      if (!replyText) {
        throw lastModelError ?? new Error("All free-tier Gemini models failed.");
      }

      const { data: savedReply } = await ctx.supabase
        .from("ai_diet_messages")
        .insert({
          conversation_id: conv.id,
          athlete_id: athlete.id,
          sender: "ASSISTANT",
          message_text: replyText,
        })
        .select("id, sender, message_text, created_at")
        .single();

      await ctx.supabase
        .from("ai_diet_conversations")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", conv.id);

      return NextResponse.json({
        reply: savedReply,
        usedToday: (usedToday ?? 0) + 1,
        dailyLimit,
      });
    } catch (aiErr) {
      const errMsg =
        aiErr instanceof Error ? aiErr.message : "Gemini API error";

      await ctx.supabase.from("ai_diet_messages").insert({
        conversation_id: conv.id,
        athlete_id: athlete.id,
        sender: "ASSISTANT",
        message_text:
          "Sorry, the AI Diet Assistant is temporarily busy. Please try again in a moment.",
        is_error: true,
        error_message: errMsg.slice(0, 300),
      });

      return NextResponse.json(
        {
          error:
            "AI Diet Assistant is temporarily unavailable. Please try again shortly.",
        },
        { status: 502 }
      );
    }
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to process AI Diet Assistant request" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const ctx = await requireUser();
    const athlete = await getAuthenticatedAthlete(ctx.supabase, ctx.userId);
    if (!athlete) {
      return NextResponse.json({ ok: true });
    }

    await ctx.supabase
      .from("ai_diet_conversations")
      .update({ is_active: false })
      .eq("athlete_id", athlete.id)
      .eq("is_active", true);

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to clear conversation" },
      { status: 500 }
    );
  }
}
