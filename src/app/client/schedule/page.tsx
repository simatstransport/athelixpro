"use client";

import React, { useEffect, useState } from "react";
import { Calendar as CalendarIcon } from "lucide-react";
import { Card, Badge } from "@/components/shared/ui";

export default function ClientSchedulePage() {
  const [appointments, setAppointments] = useState<
    { id: string; title: string; appointment_type: string; scheduled_at: string; status: string }[]
  >([]);

  useEffect(() => {
    fetch("/api/calendar")
      .then((r) => r.json())
      .then((d) => setAppointments(d.appointments ?? []));
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold tracking-tight">My Schedule</h1>
      <Card>
        <div className="flex items-center gap-2 mb-4">
          <CalendarIcon className="w-4 h-4 text-[#C6FF45]" />
          <h2 className="text-sm font-semibold">Upcoming Events</h2>
        </div>
        {appointments.length === 0 ? (
          <p className="text-sm text-[#90949E]">
            No upcoming appointments scheduled.
          </p>
        ) : (
          <div className="space-y-2.5">
            {appointments.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between rounded-xl bg-[#191C22] px-3.5 py-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-white">{a.title}</p>
                  <p className="text-[#90949E]">
                    {new Date(a.scheduled_at).toLocaleString("en-IN")}
                  </p>
                </div>
                <Badge variant="lime">{a.appointment_type}</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
