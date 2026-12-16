"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { Card, Button, Badge } from "@/components/shared/ui";

interface AssessmentRow {
  id: string;
  full_name: string;
  fitness_goal: string;
  onboarding_status: string;
  assessment_status: string;
  completionPct: number;
  computed_bmi: number | null;
  computed_calories: number | null;
  computed_protein_g: number | null;
  missingByProgramme: {
    DIET: string[];
    WORKOUT: string[];
    PROGRESS: string[];
  };
  health_conditions: string;
  injuries_restrictions: string;
}

export function AdminAssessmentsPanel() {
  const [rows, setRows] = useState<AssessmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/assessments");
      const data = await res.json();
      setRows(data.assessments ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAction(
    athleteId: string,
    action: "APPROVE" | "REQUEST_UPDATE"
  ) {
    const notes =
      action === "REQUEST_UPDATE"
        ? "Please complete your missing body measurements and diet details."
        : "Fitness assessment approved by coach.";

    const res = await fetch("/api/admin/assessments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ athlete_id: athleteId, action, notes }),
    });
    if (res.ok) {
      setMsg(
        action === "APPROVE"
          ? "Assessment approved."
          : "Profile update requested from client."
      );
      await load();
    }
  }

  if (loading) {
    return <p className="text-sm text-[#90949E]">Loading assessments...</p>;
  }

  return (
    <div className="space-y-4">
      {msg && (
        <div className="rounded-xl border border-[#C6FF45]/40 bg-[#C6FF45]/10 px-4 py-2.5 text-xs text-[#C6FF45]">
          {msg}
        </div>
      )}

      {rows.map((r) => {
        const missingCount = new Set([
          ...r.missingByProgramme.DIET,
          ...r.missingByProgramme.WORKOUT,
        ]).size;

        return (
          <Card key={r.id} className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-white">
                  {r.full_name}
                </h3>
                <p className="text-xs text-[#90949E]">
                  Goal: {r.fitness_goal.replace(/_/g, " ")} &bull; Completion:{" "}
                  <span className="text-[#C6FF45] font-semibold">
                    {r.completionPct}%
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={
                    r.onboarding_status === "COMPLETED"
                      ? "success"
                      : r.onboarding_status === "SKIPPED"
                        ? "warning"
                        : "default"
                  }
                >
                  Onboarding: {r.onboarding_status}
                </Badge>
                <Badge
                  variant={
                    r.assessment_status === "APPROVED"
                      ? "lime"
                      : r.assessment_status === "UPDATE_REQUESTED"
                        ? "danger"
                        : "default"
                  }
                >
                  {r.assessment_status}
                </Badge>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="rounded-xl bg-[#191C22] p-2.5">
                <span className="text-[#90949E]">Est. BMI:</span>{" "}
                <strong className="text-white">{r.computed_bmi ?? "—"}</strong>
              </div>
              <div className="rounded-xl bg-[#191C22] p-2.5">
                <span className="text-[#90949E]">Est. Calories:</span>{" "}
                <strong className="text-[#C6FF45]">
                  {r.computed_calories ? `${r.computed_calories} kcal` : "—"}
                </strong>
              </div>
              <div className="rounded-xl bg-[#191C22] p-2.5">
                <span className="text-[#90949E]">Est. Protein:</span>{" "}
                <strong className="text-white">
                  {r.computed_protein_g ? `${r.computed_protein_g}g` : "—"}
                </strong>
              </div>
              <div className="rounded-xl bg-[#191C22] p-2.5">
                <span className="text-[#90949E]">Missing Fields:</span>{" "}
                <strong
                  className={
                    missingCount > 0 ? "text-amber-400" : "text-emerald-400"
                  }
                >
                  {missingCount}
                </strong>
              </div>
            </div>

            {(r.health_conditions || r.injuries_restrictions) && (
              <p className="text-xs text-amber-300">
                Health / Restrictions: {r.health_conditions || "None"} &bull;{" "}
                {r.injuries_restrictions || "No injuries"}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[#272B32]">
              <Button
                variant="secondary"
                className="py-1.5 px-3 text-xs"
                onClick={() => handleAction(r.id, "REQUEST_UPDATE")}
              >
                <AlertCircle className="w-3.5 h-3.5" />
                Request Update
              </Button>
              <Button
                className="py-1.5 px-3 text-xs"
                onClick={() => handleAction(r.id, "APPROVE")}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Approve Assessment
              </Button>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
