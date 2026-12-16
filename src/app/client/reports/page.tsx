"use client";

import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { Athlete, BodyMeasurement } from "@/types/database";
import { Card, Button } from "@/components/shared/ui";
import { formatDate } from "@/lib/utils";

export default function ClientReportsPage() {
  const [athlete, setAthlete] = useState<Athlete | null>(null);
  const [measurements, setMeasurements] = useState<BodyMeasurement[]>([]);

  useEffect(() => {
    fetch("/api/athletes")
      .then((r) => r.json())
      .then(async (d) => {
        const me = d.athletes?.[0];
        if (!me) return;
        setAthlete(me);
        const mRes = await fetch(`/api/measurements?athleteId=${me.id}`);
        const mData = await mRes.json();
        setMeasurements(mData.measurements ?? []);
      });
  }, []);

  function downloadPdf() {
    if (!athlete) return;
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("ATHLETIX PRO — Personal Progress Report", 14, 20);
    doc.setFontSize(10);
    doc.text(`Athlete: ${athlete.full_name}`, 14, 30);
    doc.text(`Goal: ${athlete.fitness_goal.replace(/_/g, " ")}`, 14, 36);

    autoTable(doc, {
      startY: 44,
      head: [["Date", "Weight (kg)", "Body Fat %", "Waist (cm)"]],
      body: measurements.map((m) => [
        formatDate(m.measurement_date),
        String(m.weight_kg),
        m.body_fat_pct ? String(m.body_fat_pct) : "—",
        m.waist_cm ? String(m.waist_cm) : "—",
      ]),
    });
    doc.save("My_Athletix_Progress.pdf");
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold tracking-tight">My Reports</h1>
        <Button onClick={downloadPdf} disabled={!athlete}>
          <Download className="w-4 h-4" />
          Download PDF
        </Button>
      </div>
      <Card>
        <p className="text-sm text-[#90949E]">
          Total body measurement entries recorded:{" "}
          <span className="text-white font-semibold">{measurements.length}</span>
        </p>
      </Card>
    </div>
  );
}
