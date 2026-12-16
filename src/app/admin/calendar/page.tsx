"use client";

import React, { useEffect, useState } from "react";
import { Calendar as CalendarIcon, Plus } from "lucide-react";
import type { Athlete } from "@/types/database";
import { Card, Button, Input, Select, Badge } from "@/components/shared/ui";

interface AptItem {
  id: string;
  title: string;
  appointment_type: string;
  scheduled_at: string;
  duration_min: number;
  status: string;
  athletes?: { full_name: string } | null;
}

export default function AdminCalendarPage() {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [appointments, setAppointments] = useState<AptItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    athlete_id: "",
    title: "",
    appointment_type: "WORKOUT",
    scheduled_at: "",
    duration_min: "45",
  });

  async function loadAll() {
    const [athRes, calRes] = await Promise.all([
      fetch("/api/athletes"),
      fetch("/api/calendar"),
    ]);
    const athData = await athRes.json();
    const calData = await calRes.json();
    const list = athData.athletes ?? [];
    setAthletes(list);
    setAppointments(calData.appointments ?? []);
    if (list.length > 0 && !form.athlete_id) {
      setForm((p) => ({ ...p, athlete_id: list[0].id }));
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setForm((p) => ({ ...p, title: "", scheduled_at: "" }));
        await loadAll();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Calendar &amp; Appointments
        </h1>
        <p className="text-sm text-[#90949E]">
          Schedule workouts, diet reviews, body measurements, and clinician
          appointments.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-4">
          <h3 className="text-base font-semibold mb-4 flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-[#C6FF45]" />
            Schedule Event
          </h3>
          <form onSubmit={handleCreate} className="space-y-3">
            <Select
              label="Athlete"
              value={form.athlete_id}
              onChange={(e) => setForm({ ...form, athlete_id: e.target.value })}
            >
              {athletes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.full_name}
                </option>
              ))}
            </Select>
            <Input
              label="Event Title *"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Monthly Body Composition Check"
            />
            <Select
              label="Type"
              value={form.appointment_type}
              onChange={(e) =>
                setForm({ ...form, appointment_type: e.target.value })
              }
            >
              <option value="WORKOUT">Workout Session</option>
              <option value="DIET_REVIEW">Diet Review</option>
              <option value="MEASUREMENT">Body Measurement</option>
              <option value="DOCTOR">Doctor Appointment</option>
              <option value="CLINICIAN_MEDICATION">
                Clinician Medication (Restricted)
              </option>
            </Select>
            <Input
              label="Date & Time *"
              type="datetime-local"
              required
              value={form.scheduled_at}
              onChange={(e) =>
                setForm({ ...form, scheduled_at: e.target.value })
              }
            />
            <Input
              label="Duration (min)"
              type="number"
              value={form.duration_min}
              onChange={(e) =>
                setForm({ ...form, duration_min: e.target.value })
              }
            />
            <Button type="submit" loading={saving} className="w-full">
              <Plus className="w-4 h-4" />
              Create Appointment
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-8">
          <h3 className="text-base font-semibold mb-4">
            Upcoming Schedule ({appointments.length})
          </h3>
          <div className="space-y-2.5">
            {appointments.length === 0 ? (
              <p className="text-sm text-[#90949E]">No events scheduled.</p>
            ) : (
              appointments.map((apt) => (
                <div
                  key={apt.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-[#272B32] bg-[#191C22] px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {apt.title}
                    </p>
                    <p className="text-xs text-[#90949E]">
                      {apt.athletes?.full_name ?? "Athlete"} &bull;{" "}
                      {new Date(apt.scheduled_at).toLocaleString("en-IN")} &bull;{" "}
                      {apt.duration_min} min
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="lime">{apt.appointment_type}</Badge>
                    <Badge>{apt.status}</Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
