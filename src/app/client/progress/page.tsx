"use client";

import React, { useEffect, useState } from "react";
import { Scale, Plus } from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import type { BodyMeasurement } from "@/types/database";
import { Card, Button, Input } from "@/components/shared/ui";
import { ProgrammeCompletionGate } from "@/components/onboarding/ProgrammeCompletionGate";
import { formatDate } from "@/lib/utils";

export default function ClientProgressPage() {
  const [athleteId, setAthleteId] = useState<string | null>(null);
  const [measurements, setMeasurements] = useState<BodyMeasurement[]>([]);
  const [weightKg, setWeightKg] = useState("");
  const [waistCm, setWaistCm] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    const athRes = await fetch("/api/athletes");
    const athData = await athRes.json();
    const me = athData.athletes?.[0];
    if (!me) return;
    setAthleteId(me.id);
    const mRes = await fetch(`/api/measurements?athleteId=${me.id}`);
    const mData = await mRes.json();
    setMeasurements(mData.measurements ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleLog(e: React.FormEvent) {
    e.preventDefault();
    if (!athleteId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/measurements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          athlete_id: athleteId,
          weight_kg: weightKg,
          waist_cm: waistCm || null,
          notes,
        }),
      });
      if (res.ok) {
        setWeightKg("");
        setWaistCm("");
        setNotes("");
        await load();
      }
    } finally {
      setSaving(false);
    }
  }

  const chartData = measurements.map((m) => ({
    date: formatDate(m.measurement_date),
    weight: Number(m.weight_kg),
  }));

  return (
    <ProgrammeCompletionGate programme="PROGRESS" title="Fitness Progress Tracking">
      <div className="space-y-5">
      <h1 className="text-xl font-bold tracking-tight">My Body Progress</h1>

      <Card>
        <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <Scale className="w-4 h-4 text-[#C6FF45]" />
          Weight Progression
        </h2>
        {chartData.length === 0 ? (
          <p className="text-xs text-[#90949E]">No weight records yet.</p>
        ) : (
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#272B32" />
                <XAxis dataKey="date" stroke="#90949E" fontSize={10} />
                <YAxis stroke="#90949E" fontSize={10} domain={["auto", "auto"]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#121419",
                    borderColor: "#272B32",
                    borderRadius: "12px",
                    color: "#fff",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="weight"
                  stroke="#C6FF45"
                  strokeWidth={2.5}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <Card>
        <h2 className="text-sm font-semibold mb-3">Log Today&apos;s Check-In</h2>
        <form onSubmit={handleLog} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Weight (kg) *"
              type="number"
              step="0.1"
              required
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
            />
            <Input
              label="Waist (cm)"
              type="number"
              step="0.1"
              value={waistCm}
              onChange={(e) => setWaistCm(e.target.value)}
            />
          </div>
          <Input
            label="Notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Morning weight"
          />
          <Button type="submit" loading={saving} disabled={!athleteId} className="w-full">
            <Plus className="w-4 h-4" />
            Save Measurement
          </Button>
        </form>
      </Card>
      </div>
    </ProgrammeCompletionGate>
  );
}
