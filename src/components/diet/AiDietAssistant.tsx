"use client";

import React, { useEffect, useRef, useState } from "react";
import { Sparkles, Send, Trash2, Bot, User } from "lucide-react";
import { Card, Button, Badge } from "@/components/shared/ui";

interface ChatMessage {
  id: string;
  sender: "USER" | "ASSISTANT";
  message_text: string;
  created_at: string;
}

const SUGGESTED_QUESTIONS = [
  "Can I eat two extra idlis?",
  "Can I replace rice with chapati?",
  "How much protein is in my breakfast?",
  "What should I eat before my workout?",
  "Suggest an affordable alternative for my lunch.",
  "How can I reach my daily protein target?",
];

export function AiDietAssistant() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [enabled, setEnabled] = useState(true);
  const [usedToday, setUsedToday] = useState(0);
  const [dailyLimit, setDailyLimit] = useState(500);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  async function loadHistory() {
    setLoading(true);
    try {
      const res = await fetch("/api/diet/ai-assistant");
      const data = await res.json();
      if (res.ok) {
        setEnabled(data.enabled ?? true);
        setUsedToday(data.usedToday ?? 0);
        setDailyLimit(data.dailyLimit ?? 500);
        setMessages(data.messages ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHistory();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setError(null);
    setInput("");

    const optimisticMsg: ChatMessage = {
      id: `temp-${Date.now()}`,
      sender: "USER",
      message_text: trimmed,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);

    try {
      const res = await fetch("/api/diet/ai-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to get AI response.");
        return;
      }
      if (data.reply) {
        setMessages((prev) => [...prev, data.reply]);
      }
      if (typeof data.usedToday === "number") {
        setUsedToday(data.usedToday);
      }
    } catch {
      setError("Network error while contacting AI Diet Assistant.");
    } finally {
      setSending(false);
    }
  }

  async function handleClear() {
    await fetch("/api/diet/ai-assistant", { method: "DELETE" });
    setMessages([]);
    setError(null);
  }

  return (
    <Card className="border-[#C6FF45]/25">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#272B32]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#C6FF45]/15 border border-[#C6FF45]/30 flex items-center justify-center text-[#C6FF45]">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">
              AI Diet Assistant
            </h2>
            <p className="text-[11px] text-[#90949E]">
              Personalized South Indian nutrition Q&amp;A based on your plan
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="lime">
            {usedToday}/{dailyLimit} today
          </Badge>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1.5 rounded-lg text-[#90949E] hover:text-red-400 hover:bg-[#191C22] cursor-pointer"
              title="Clear conversation"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {!enabled ? (
        <p className="py-6 text-center text-xs text-[#90949E]">
          AI Diet Assistant is currently paused by your coach.
        </p>
      ) : (
        <div className="space-y-3 pt-3">
          {/* Suggested Questions */}
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => sendMessage(q)}
                className="rounded-full border border-[#272B32] bg-[#191C22] hover:border-[#C6FF45]/50 px-3 py-1 text-[11px] text-[#90949E] hover:text-white transition-colors cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Chat History */}
          <div className="h-72 overflow-y-auto rounded-xl border border-[#272B32] bg-[#08090B] p-3 space-y-3">
            {loading ? (
              <p className="text-xs text-[#90949E]">Loading chat...</p>
            ) : messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <Bot className="w-6 h-6 text-[#C6FF45] mb-2" />
                <p className="text-xs text-[#90949E]">
                  Ask me anything about your assigned meals, gram quantities,
                  protein targets, or affordable Tamil Nadu food swaps.
                </p>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex gap-2.5 ${
                    m.sender === "USER" ? "justify-end" : "justify-start"
                  }`}
                >
                  {m.sender === "ASSISTANT" && (
                    <div className="w-6 h-6 rounded-lg bg-[#C6FF45]/15 text-[#C6FF45] flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-3.5 h-3.5" />
                    </div>
                  )}
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs whitespace-pre-wrap leading-relaxed ${
                      m.sender === "USER"
                        ? "bg-[#C6FF45] text-[#08090B] font-medium"
                        : "bg-[#191C22] border border-[#272B32] text-white"
                    }`}
                  >
                    {m.message_text}
                  </div>
                  {m.sender === "USER" && (
                    <div className="w-6 h-6 rounded-lg bg-[#191C22] text-[#90949E] flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              ))
            )}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-[#C6FF45]">
                <Bot className="w-4 h-4 animate-pulse" />
                <span>AI Diet Assistant is thinking...</span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {error && (
            <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about idli, rice replacement, protein, pre-workout..."
              disabled={sending}
              className="flex-1 rounded-xl border border-[#272B32] bg-[#191C22] px-3.5 py-2.5 text-xs text-white placeholder:text-[#5E636E] focus:border-[#C6FF45] focus:outline-none"
            />
            <Button
              type="submit"
              loading={sending}
              disabled={!input.trim()}
              className="px-4"
            >
              <Send className="w-3.5 h-3.5" />
            </Button>
          </form>
        </div>
      )}
    </Card>
  );
}
