"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Sparkles, ArrowRight, X } from "lucide-react";
import { Card, Button, Badge } from "@/components/shared/ui";

export function WelcomeAssessmentBanner({
  initialStatus,
  assessmentStatus,
  updateNotes,
  completionPct,
}: {
  initialStatus: string;
  assessmentStatus: string;
  updateNotes?: string;
  completionPct: number;
}) {
  const [dismissed, setDismissed] = useState(false);
  const [skipping, setSkipping] = useState(false);

  const shouldShow =
    !dismissed &&
    (initialStatus === "NOT_STARTED" ||
      assessmentStatus === "UPDATE_REQUESTED");

  if (!shouldShow) return null;

  async function handleSkip() {
    setSkipping(true);
    try {
      await fetch("/api/client/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SKIP" }),
      });
      setDismissed(true);
    } finally {
      setSkipping(false);
    }
  }

  return (
    <Card className="border-[#C6FF45]/40 bg-gradient-to-br from-[#121419] to-[#191C22]">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Badge variant="lime">
              <Sparkles className="w-3 h-3 mr-1" />
              {assessmentStatus === "UPDATE_REQUESTED"
                ? "Profile Update Requested"
                : "Welcome to ATHLETIX PRO"}
            </Badge>
            <span className="text-xs text-[#90949E]">
              {completionPct}% complete
            </span>
          </div>
          <h2 className="text-base font-semibold text-white">
            {assessmentStatus === "UPDATE_REQUESTED"
              ? "Your coach requested a quick profile update"
              : "Complete your personalized Fitness & Nutrition Assessment"}
          </h2>
          <p className="text-xs text-[#90949E] leading-relaxed max-w-xl">
            {assessmentStatus === "UPDATE_REQUESTED" && updateNotes
              ? updateNotes
              : "Share your body measurements, South Indian diet preferences, and training schedule so your coach can tailor your plan. You can also skip for now and explore your dashboard."}
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Link
              href="/client/onboarding"
              className="inline-flex items-center gap-2 rounded-xl bg-[#C6FF45] hover:bg-[#d2ff6b] text-[#08090B] font-semibold text-xs px-4 py-2.5 transition-colors"
            >
              Complete Profile
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            {assessmentStatus !== "UPDATE_REQUESTED" && (
              <Button
                variant="secondary"
                loading={skipping}
                onClick={handleSkip}
                className="text-xs py-2"
              >
                Skip for Now
              </Button>
            )}
          </div>
        </div>
        <button
          onClick={handleSkip}
          className="p-1.5 text-[#90949E] hover:text-white cursor-pointer"
          title="Skip for now"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </Card>
  );
}
