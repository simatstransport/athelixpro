"use client";

import React, { useEffect, useState } from "react";
import { Scale, Plus, TrendingUp } from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import type { Athlete, BodyMeasurement } from "@/types/database";
import {
  Card,
  Button,
  Input,
  Select,
  Badge,
  EmptyState,
} from "@/components/shared/ui";
import { formatDate } from "@/lib/utils";

export default function AdminProgressPage() {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [selectedAthleteId, setSelectedAthleteId] = useState("");
  const [measurements, setMeasurements] = useState<BodyMeasurement[]>([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    weight_kg: "",
    height_cm: "",
    body_fat_pct: "",
    chest_cm: "",
    waist_cm: "",
    arms_cm: "",
    thighs_cm: "",
    shoulders_cm: "",
    measurement_date: new Date().toISOString().slice(0, 10),
    notes: "",
  });

  useEffect(() => {
    fetch("/api/athletes")
      .then((r) => r.json())
      .then((d) => {
        const list = (d.athletes ?? []).filter((a: Athlete) => !a.is_archived);
        setAthletes(list);
        if (list.length > 0) setSelectedAthleteId(list[0].id);
      });
  }, []);

  async function loadMeasurements(athleteId: string) {
    if (!athleteId) return;
    const res = await fetch(`/api/measurements?athleteId=${athleteId}`);
    const data = await res.json();
    setMeasurements(data.measurements ?? []);
  }

  useEffect(() => {
    if (selectedAthleteId) loadMeasurements(selectedAthleteId);
  }, [selectedAthleteId]);

  async function handleAddMeasurement(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedAthleteId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/measurements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          athlete_id: selectedAthleteId,
          weight_kg: form.weight_kg,
          height_cm: form.height_cm || null,
          body_fat_pct: form.body_fat_pct || null,
          chest_cm: form.chest_cm || null,
          waist_cm: form.waist_cm || null,
          arms_cm: form.arms_cm || null,
          thighs_cm: form.thighs_cm || null,
          shoulders_cm: form.shoulders_cm || null,
          measurement_date: form.measurement_date,
          notes: form.notes,
        }),
      });
      if (res.ok) {
        setForm((prev) => ({ ...prev, weight_kg: "", notes: "" }));
        await loadMeasurements(selectedAthleteId);
      }
    } finally {
      setSaving(false);
    }
  }

  const chartData = measurements.map((m) => ({
    date: formatDate(m.measurement_date),
    weight: Number(m.weight_kg),
    bodyFat: m.body_fat_pct ? Number(m.body_fat_pct) : null,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Body Measurements &amp; Progress
          </h1>
          <p className="text-sm text-[#90949E]">
            Append-only historical body composition tracking (never overwrites
            past records).
          </p>
        </div>
        <div className="w-full sm:w-64">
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
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5">
          <h3 className="text-base font-semibold mb-4 flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#C6FF45]" />
            Log New Measurement
          </h3>
          <form onSubmit={handleAddMeasurement} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Weight (kg) *"
                type="number"
                step="0.1"
                required
                value={form.weight_kg}
                onChange={(e) =>
                  setForm({ ...form, weight_kg: e.target.value })
                }
              />
              <Input
                label="Body Fat (%)"
                type="number"
                step="0.1"
                value={form.body_fat_pct}
                onChange={(e) =>
                  setForm({ ...form, body_fat_pct: e.target.value })
                }
              />
              <Input
                label="Chest (cm)"
                type="number"
                step="0.1"
                value={form.chest_cm}
                onChange={(e) => setForm({ ...form, chest_cm: e.target.value })}
              />
              <Input
                label="Waist (cm)"
                type="number"
                step="0.1"
                value={form.waist_cm}
                onChange={(e) => setForm({ ...form, waist_cm: e.target.value })}
              />
              <Input
                label="Arms (cm)"
                type="number"
                step="0.1"
                value={form.arms_cm}
                onChange={(e) => setForm({ ...form, arms_cm: e.target.value })}
              />
              <Input
                label="Thighs (cm)"
                type="number"
                step="0.1"
                value={form.thighs_cm}
                onChange={(e) =>
                  setForm({ ...form, thighs_cm: e.target.value })
                }
              />
              <Input
                label="Shoulders (cm)"
                type="number"
                step="0.1"
                value={form.shoulders_cm}
                onChange={(e) =>
                  setForm({ ...form, shoulders_cm: e.target.value })
                }
              />
              <Input
                label="Date"
                type="date"
                value={form.measurement_date}
                onChange={(e) =>
                  setForm({ ...form, measurement_date: e.target.value })
                }
              />
            </div>
            <Input
              label="Notes"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Morning fasted check-in"
            />
            <Button type="submit" loading={saving} className="w-full">
              <Plus className="w-4 h-4" />
              Append Measurement Record
            </Button>
          </form>
        </Card>

        <div className="lg:col-span-7 space-y-6">
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold">
                Weight Progression Chart
              </h3>
              <Badge variant="lime">{measurements.length} records</Badge>
            </div>
            {chartData.length === 0 ? (
              <EmptyState
                icon={TrendingUp}
                title="No measurement history"
                description="Log the first body measurement on the left to plot weight trends."
              />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#272B32" />
                    <XAxis dataKey="date" stroke="#90949E" fontSize={11} />
                    <YAxis
                      stroke="#90949E"
                      fontSize={11}
                      domain={["auto", "auto"]}
                    />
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
                      dot={{ fill: "#C6FF45" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card>
            <h3 className="text-base font-semibold mb-3">
              Measurement Timeline
            </h3>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {[...measurements].reverse().map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-xl bg-[#191C22] px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">
                      {formatDate(m.measurement_date)}
                    </p>
                    <p className="text-[#90949E]">{m.notes || "Check-in"}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-[#C6FF45]">{m.weight_kg} kg</p>
                    <p className="text-[#90949E]">
                      {m.body_fat_pct ? `${m.body_fat_pct}% BF • ` : ""}
                      {m.waist_cm ? `Waist ${m.waist_cm}cm` : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
