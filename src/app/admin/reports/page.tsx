"use client";

import React, { useEffect, useState } from "react";
import { Download, FileBarChart } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { Athlete, BodyMeasurement } from "@/types/database";
import { Card, Button, Select, Badge } from "@/components/shared/ui";
import { formatCurrencyINR, formatDate } from "@/lib/utils";

export default function AdminReportsPage() {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [selectedAthleteId, setSelectedAthleteId] = useState("");
  const [measurements, setMeasurements] = useState<BodyMeasurement[]>([]);
  const [workoutLogs, setWorkoutLogs] = useState<
    { log_date: string; weight_lifted_kg: number; actual_reps: string; exercises?: { name: string } | null }[]
  >([]);

  useEffect(() => {
    fetch("/api/athletes")
      .then((r) => r.json())
      .then((d) => {
        const list = d.athletes ?? [];
        setAthletes(list);
        if (list.length > 0) setSelectedAthleteId(list[0].id);
      });
  }, []);

  useEffect(() => {
    if (!selectedAthleteId) return;
    Promise.all([
      fetch(`/api/measurements?athleteId=${selectedAthleteId}`).then((r) =>
        r.json()
      ),
      fetch(`/api/workouts/logs?athleteId=${selectedAthleteId}`).then((r) =>
        r.json()
      ),
    ]).then(([mData, wData]) => {
      setMeasurements(mData.measurements ?? []);
      setWorkoutLogs(wData.logs ?? []);
    });
  }, [selectedAthleteId]);

  const athlete = athletes.find((a) => a.id === selectedAthleteId);

  function exportPdf() {
    if (!athlete) return;
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text("ATHLETIX PRO — Athlete Progress Report", 14, 20);
    doc.setFontSize(10);
    doc.text(`Athlete: ${athlete.full_name}`, 14, 30);
    doc.text(
      `Goal: ${athlete.fitness_goal.replace(/_/g, " ")} | Diet: ${athlete.food_preference} (${formatCurrencyINR(athlete.daily_food_budget_inr)}/day)`,
      14,
      36
    );
    doc.text(`Generated: ${new Date().toLocaleDateString("en-IN")}`, 14, 42);

    autoTable(doc, {
      startY: 50,
      head: [["Date", "Weight (kg)", "Body Fat %", "Waist (cm)", "Notes"]],
      body: measurements.map((m) => [
        formatDate(m.measurement_date),
        String(m.weight_kg),
        m.body_fat_pct ? String(m.body_fat_pct) : "—",
        m.waist_cm ? String(m.waist_cm) : "—",
        m.notes || "—",
      ]),
    });

    doc.save(`${athlete.full_name.replace(/\s+/g, "_")}_Progress_Report.pdf`);
  }

  const initialWeight = measurements[0]?.weight_kg;
  const currentWeight =
    measurements[measurements.length - 1]?.weight_kg ??
    athlete?.current_weight_kg;
  const weightDelta =
    initialWeight && currentWeight
      ? (Number(currentWeight) - Number(initialWeight)).toFixed(1)
      : "—";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Reports &amp; PDF Exports
          </h1>
          <p className="text-sm text-[#90949E]">
            Individual athlete progress reports, weight deltas, and training
            logs.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Select
            value={selectedAthleteId}
            onChange={(e) => setSelectedAthleteId(e.target.value)}
          >
            {athletes.map((a) => (
              <option key={a.id} value={a.id}>
                {a.full_name}
              </option>
            ))}
          </Select>
          <Button onClick={exportPdf} disabled={!athlete}>
            <Download className="w-4 h-4" />
            Export PDF
          </Button>
        </div>
      </div>

      {athlete && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <p className="text-xs text-[#90949E]">Initial Weight</p>
            <p className="text-2xl font-bold mt-1">
              {initialWeight ? `${initialWeight} kg` : "—"}
            </p>
          </Card>
          <Card>
            <p className="text-xs text-[#90949E]">Current Weight</p>
            <p className="text-2xl font-bold mt-1 text-[#C6FF45]">
              {currentWeight ? `${currentWeight} kg` : "—"}
            </p>
          </Card>
          <Card>
            <p className="text-xs text-[#90949E]">Net Change</p>
            <p className="text-2xl font-bold mt-1">
              {weightDelta === "—" ? "—" : `${weightDelta} kg`}
            </p>
          </Card>
        </div>
      )}

      <Card>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold flex items-center gap-2">
            <FileBarChart className="w-4 h-4 text-[#C6FF45]" />
            Recent Exercise Performance Logs
          </h3>
          <Badge variant="lime">{workoutLogs.length} entries</Badge>
        </div>
        {workoutLogs.length === 0 ? (
          <p className="text-sm text-[#90949E]">
            No workout performance logs recorded yet.
          </p>
        ) : (
          <div className="space-y-2">
            {workoutLogs.slice(0, 10).map((log, i) => (
              <div
                key={i}
                className="flex items-center justify-between rounded-xl bg-[#191C22] px-4 py-2.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-white">
                    {log.exercises?.name ?? "Exercise"}
                  </p>
                  <p className="text-[#90949E]">{formatDate(log.log_date)}</p>
                </div>
                <span className="font-semibold text-[#C6FF45]">
                  {log.weight_lifted_kg} kg &bull; {log.actual_reps || "—"} reps
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
