"use client";

import React, { useEffect, useState } from "react";
import { ShieldAlert, Plus, Lock, FileText } from "lucide-react";
import type {
  Athlete,
  MedicationAdminLog,
  MedicationRecord,
} from "@/types/database";
import { Card, Button, Input, Select, Badge } from "@/components/shared/ui";
import { formatDate } from "@/lib/utils";

export default function AdminMedicalPage() {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [selectedAthleteId, setSelectedAthleteId] = useState("");
  const [medications, setMedications] = useState<MedicationRecord[]>([]);
  const [adminLogs, setAdminLogs] = useState<MedicationAdminLog[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [medForm, setMedForm] = useState({
    medication_name: "",
    brand_name: "",
    compound_name: "",
    prescribed_quantity: "",
    prescribed_unit: "mL",
    prescribing_doctor: "",
    clinician_directions: "",
  });

  const [logForm, setLogForm] = useState({
    medication_record_id: "",
    administered_quantity_ml: "",
    administration_date: new Date().toISOString().slice(0, 10),
    administration_time: "09:00",
    administration_notes: "",
  });

  useEffect(() => {
    fetch("/api/athletes")
      .then((r) => r.json())
      .then((d) => {
        const list = d.athletes ?? [];
        setAthletes(list);
        if (list.length > 0) setSelectedAthleteId(list[0].id);
      });
  }, []);

  async function loadMedicalData(athleteId: string) {
    if (!athleteId) return;
    setError(null);
    const res = await fetch(`/api/medical?athleteId=${athleteId}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Access denied to restricted medical records.");
      setMedications([]);
      setAdminLogs([]);
      return;
    }
    setMedications(data.medications ?? []);
    setAdminLogs(data.administrationLogs ?? []);
    if (data.medications?.length > 0) {
      setLogForm((p) => ({
        ...p,
        medication_record_id: data.medications[0].id,
      }));
    }
  }

  useEffect(() => {
    if (selectedAthleteId) loadMedicalData(selectedAthleteId);
  }, [selectedAthleteId]);

  async function handleAddMedication(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/medical", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          athlete_id: selectedAthleteId,
          ...medForm,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error);
        return;
      }
      setMedForm({
        medication_name: "",
        brand_name: "",
        compound_name: "",
        prescribed_quantity: "",
        prescribed_unit: "mL",
        prescribing_doctor: "",
        clinician_directions: "",
      });
      await loadMedicalData(selectedAthleteId);
    } finally {
      setSaving(false);
    }
  }

  async function handleLogAdministration(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/medical", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "LOG_ADMINISTRATION",
          athlete_id: selectedAthleteId,
          ...logForm,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error);
        return;
      }
      setLogForm((p) => ({
        ...p,
        administered_quantity_ml: "",
        administration_notes: "",
      }));
      await loadMedicalData(selectedAthleteId);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">
              Restricted Medical Records
            </h1>
            <Badge variant="warning">
              <Lock className="w-3 h-3 mr-1" />
              Admin &amp; Clinician Only
            </Badge>
          </div>
          <p className="text-sm text-[#90949E]">
            Strictly isolated from athlete accounts via PostgreSQL RLS &amp;
            server guards. Clinician-documented directions only.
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

      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          <ShieldAlert className="w-5 h-5 shrink-0 text-red-400" />
          <div>
            <p className="font-semibold">Access Restricted</p>
            <p className="text-xs mt-0.5">{error}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h3 className="text-base font-semibold mb-4 flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#C6FF45]" />
            Document Clinician Prescription
          </h3>
          <form onSubmit={handleAddMedication} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Medication Name *"
                required
                value={medForm.medication_name}
                onChange={(e) =>
                  setMedForm({ ...medForm, medication_name: e.target.value })
                }
              />
              <Input
                label="Brand Name"
                value={medForm.brand_name}
                onChange={(e) =>
                  setMedForm({ ...medForm, brand_name: e.target.value })
                }
              />
              <Input
                label="Compound"
                value={medForm.compound_name}
                onChange={(e) =>
                  setMedForm({ ...medForm, compound_name: e.target.value })
                }
              />
              <Input
                label="Prescribing Doctor *"
                required
                value={medForm.prescribing_doctor}
                onChange={(e) =>
                  setMedForm({ ...medForm, prescribing_doctor: e.target.value })
                }
              />
              <Input
                label="Prescribed Quantity *"
                required
                value={medForm.prescribed_quantity}
                onChange={(e) =>
                  setMedForm({
                    ...medForm,
                    prescribed_quantity: e.target.value,
                  })
                }
              />
              <Input
                label="Unit"
                value={medForm.prescribed_unit}
                onChange={(e) =>
                  setMedForm({ ...medForm, prescribed_unit: e.target.value })
                }
              />
            </div>
            <Input
              label="Treating Clinician Directions *"
              required
              value={medForm.clinician_directions}
              onChange={(e) =>
                setMedForm({
                  ...medForm,
                  clinician_directions: e.target.value,
                })
              }
              placeholder="Exact instructions from treating physician"
            />
            <Button type="submit" loading={saving} className="w-full">
              <Plus className="w-4 h-4" />
              Save Clinician Record
            </Button>
          </form>
        </Card>

        <Card>
          <h3 className="text-base font-semibold mb-4">
            Log Medication Administration (mL)
          </h3>
          <form onSubmit={handleLogAdministration} className="space-y-3">
            <Select
              label="Medication Record"
              value={logForm.medication_record_id}
              onChange={(e) =>
                setLogForm({ ...logForm, medication_record_id: e.target.value })
              }
            >
              {medications.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.medication_name} ({m.prescribed_quantity}{" "}
                  {m.prescribed_unit})
                </option>
              ))}
            </Select>
            <div className="grid grid-cols-3 gap-3">
              <Input
                label="Administered (mL) *"
                type="number"
                step="0.01"
                required
                value={logForm.administered_quantity_ml}
                onChange={(e) =>
                  setLogForm({
                    ...logForm,
                    administered_quantity_ml: e.target.value,
                  })
                }
              />
              <Input
                label="Date *"
                type="date"
                required
                value={logForm.administration_date}
                onChange={(e) =>
                  setLogForm({
                    ...logForm,
                    administration_date: e.target.value,
                  })
                }
              />
              <Input
                label="Exact Time *"
                type="time"
                required
                value={logForm.administration_time}
                onChange={(e) =>
                  setLogForm({
                    ...logForm,
                    administration_time: e.target.value,
                  })
                }
              />
            </div>
            <Input
              label="Administration Notes"
              value={logForm.administration_notes}
              onChange={(e) =>
                setLogForm({ ...logForm, administration_notes: e.target.value })
              }
            />
            <Button
              type="submit"
              loading={saving}
              disabled={medications.length === 0}
              className="w-full"
            >
              Record Administration Log
            </Button>
          </form>
        </Card>
      </div>

      {/* History Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h3 className="text-base font-semibold mb-3">
            Documented Prescriptions &amp; Medications
          </h3>
          {medications.length === 0 ? (
            <p className="text-sm text-[#90949E]">No records visible.</p>
          ) : (
            <div className="space-y-2.5">
              {medications.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl bg-[#191C22] p-3.5 text-xs space-y-1"
                >
                  <div className="flex justify-between font-semibold text-white">
                    <span>
                      {m.medication_name}{" "}
                      {m.brand_name ? `(${m.brand_name})` : ""}
                    </span>
                    <span className="text-[#C6FF45]">
                      {m.prescribed_quantity} {m.prescribed_unit}
                    </span>
                  </div>
                  <p className="text-[#90949E]">
                    Compound: {m.compound_name || "—"} &bull; Dr.{" "}
                    {m.prescribing_doctor}
                  </p>
                  <p className="text-[#90949E]">{m.clinician_directions}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h3 className="text-base font-semibold mb-3">
            Administration History
          </h3>
          {adminLogs.length === 0 ? (
            <p className="text-sm text-[#90949E]">No administration logs.</p>
          ) : (
            <div className="space-y-2.5">
              {adminLogs.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between rounded-xl bg-[#191C22] px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">
                      {formatDate(l.administration_date)} at{" "}
                      {l.administration_time}
                    </p>
                    <p className="text-[#90949E]">
                      {l.administration_notes || "Clinician-directed log"}
                    </p>
                  </div>
                  <Badge variant="lime">
                    {l.administered_quantity_ml} {l.administered_unit}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
