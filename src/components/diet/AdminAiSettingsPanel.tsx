"use client";

import React, { useEffect, useState } from "react";
import { Bot, Save } from "lucide-react";
import { Card, Button, Input, Badge } from "@/components/shared/ui";

export function AdminAiSettingsPanel() {
  const [isEnabled, setIsEnabled] = useState(true);
  const [dailyLimit, setDailyLimit] = useState(500);
  const [styleNotes, setStyleNotes] = useState("");
  const [stats, setStats] = useState({
    totalMessages: 0,
    todayMessages: 0,
    errorCount: 0,
  });
  const [recentQuestions, setRecentQuestions] = useState<
    {
      id: string;
      message_text: string;
      created_at: string;
      athletes?: { full_name: string } | null;
    }[]
  >([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/ai-settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) {
          setIsEnabled(d.settings.is_enabled);
          setDailyLimit(d.settings.daily_message_limit);
          setStyleNotes(d.settings.response_style_notes ?? "");
        }
        if (d.stats) setStats(d.stats);
        if (d.recentQuestions) setRecentQuestions(d.recentQuestions);
      });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/ai-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          is_enabled: isEnabled,
          daily_message_limit: dailyLimit,
          response_style_notes: styleNotes,
        }),
      });
      if (res.ok) {
        setMsg("AI Diet Assistant settings saved.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <Bot className="w-5 h-5 text-[#C6FF45]" />
          <div>
            <h3 className="text-base font-semibold">
              Gemini AI Diet Assistant Controls
            </h3>
            <p className="text-xs text-[#90949E]">
              Manage availability, daily rate limits, usage stats, and review
              athlete questions.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="lime">Today: {stats.todayMessages}</Badge>
          <Badge>Total: {stats.totalMessages}</Badge>
          <Badge variant={stats.errorCount > 0 ? "danger" : "default"}>
            Errors: {stats.errorCount}
          </Badge>
        </div>
      </div>

      {msg && (
        <p className="mb-3 text-xs text-[#C6FF45] bg-[#C6FF45]/10 border border-[#C6FF45]/30 rounded-xl px-3 py-2">
          {msg}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleSave} className="space-y-3">
          <label className="flex items-center gap-2.5 text-sm text-white cursor-pointer">
            <input
              type="checkbox"
              checked={isEnabled}
              onChange={(e) => setIsEnabled(e.target.checked)}
              className="accent-[#C6FF45] w-4 h-4"
            />
            Enable AI Diet Assistant for Athletes
          </label>
          <Input
            label="Daily Message Limit per Athlete"
            type="number"
            min={1}
            max={500}
            value={dailyLimit}
            onChange={(e) => setDailyLimit(Number(e.target.value))}
          />
          <Input
            label="Response Behaviour / Coaching Notes"
            value={styleNotes}
            onChange={(e) => setStyleNotes(e.target.value)}
            placeholder="Friendly, simple, Tamil Nadu budget-focused"
          />
          <Button type="submit" loading={saving}>
            <Save className="w-4 h-4" />
            Save Chatbot Settings
          </Button>
        </form>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#90949E] mb-2">
            Recent Athlete Questions
          </h4>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {recentQuestions.length === 0 ? (
              <p className="text-xs text-[#90949E]">
                No athlete questions recorded yet.
              </p>
            ) : (
              recentQuestions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-xl bg-[#191C22] px-3 py-2 text-xs"
                >
                  <p className="font-semibold text-[#C6FF45]">
                    {q.athletes?.full_name ?? "Athlete"}
                  </p>
                  <p className="text-white mt-0.5">{q.message_text}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
