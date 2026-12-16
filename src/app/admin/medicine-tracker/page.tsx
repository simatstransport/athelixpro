"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Pill,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Clock,
  FileBarChart,
  Download,
  RefreshCw,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { Athlete } from "@/types/database";
import {
  getMondayToSundayBounds,
  type DailyMedicineHistoryItem,
  type MedicineIntakeRecord,
  type MedicineStatus,
} from "@/lib/calculations/medicine-report";
import {
  Card,
  Button,
  Input,
  Select,
  Badge,
  Modal,
} from "@/components/shared/ui";
import { formatDate } from "@/lib/utils";

interface WeeklyReportRow {
  id: string;
  athlete_id: string;
  week_start_date: string;
  week_end_date: string;
  version_number: number;
  is_latest: boolean;
  total_intake_days: number;
  taken_count: number;
  missed_count: number;
  pending_count: number;
  adherence_pct: number;
  daily_history: DailyMedicineHistoryItem[];
  admin_remarks: string;
  is_auto_generated: boolean;
  created_at: string;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export default function MedicineTrackerPage() {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [selectedAthleteId, setSelectedAthleteId] = useState("");
  const [logs, setLogs] = useState<MedicineIntakeRecord[]>([]);
  const [reports, setReports] = useState<WeeklyReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Calendar Month State
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth()); // 0..11

  // Date Click Modal State
  const [modalDate, setModalDate] = useState<string | null>(null);
  const [entryStatus, setEntryStatus] = useState<MedicineStatus>("TAKEN");
  const [entryTime, setEntryTime] = useState("09:00");
  const [entryNotes, setEntryNotes] = useState("");
  const [savingEntry, setSavingEntry] = useState(false);

  // Weekly Report State
  const [weekAnchorDate, setWeekAnchorDate] = useState(
    now.toISOString().slice(0, 10)
  );
  const [adminRemarks, setAdminRemarks] = useState("");
  const [generatingReport, setGeneratingReport] = useState(false);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/athletes")
      .then((r) => r.json())
      .then((d) => {
        const list = (d.athletes ?? []).filter((a: Athlete) => !a.is_archived);
        setAthletes(list);
        if (list.length > 0) {
          setSelectedAthleteId(list[0].id);
        } else {
          setLoading(false);
        }
      });
  }, []);

  async function loadTrackerData(athleteId: string) {
    if (!athleteId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/medicine-tracker?athleteId=${athleteId}`);
      const data = await res.json();
      setLogs(data.logs ?? []);
      const reps: WeeklyReportRow[] = data.reports ?? [];
      setReports(reps);
      if (reps.length > 0) {
        const latest = reps.find((r) => r.is_latest) ?? reps[0];
        setSelectedReportId(latest.id);
      } else {
        setSelectedReportId(null);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (selectedAthleteId) loadTrackerData(selectedAthleteId);
  }, [selectedAthleteId]);

  const selectedAthlete = athletes.find((a) => a.id === selectedAthleteId);
  const logsByDate = useMemo(
    () => new Map(logs.map((l) => [l.intake_date, l])),
    [logs]
  );

  // Build Monday-first calendar cells
  const calendarCells = useMemo(() => {
    const firstDay = new Date(Date.UTC(calYear, calMonth, 1));
    const daysInMonth = new Date(Date.UTC(calYear, calMonth + 1, 0)).getUTCDate();
    const startOffset = (firstDay.getUTCDay() + 6) % 7; // Mon=0..Sun=6
    const cells: { dateStr: string | null; dayNum: number | null }[] = [];

    for (let i = 0; i < startOffset; i++) {
      cells.push({ dateStr: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(calMonth + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      cells.push({ dateStr: `${calYear}-${mm}-${dd}`, dayNum: d });
    }
    return cells;
  }, [calYear, calMonth]);

  function openDateModal(dateStr: string) {
    const existing = logsByDate.get(dateStr);
    setModalDate(dateStr);
    setEntryStatus(existing?.status ?? "TAKEN");
    setEntryTime(existing?.intake_time?.slice(0, 5) ?? "09:00");
    setEntryNotes(existing?.notes ?? "");
  }

  async function handleSaveEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedAthleteId || !modalDate) return;
    setSavingEntry(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/medicine-tracker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          athlete_id: selectedAthleteId,
          intake_date: modalDate,
          intake_time: entryTime,
          status: entryStatus,
          notes: entryNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(`Error: ${data.error}`);
        return;
      }
      setStatusMsg(
        data.corrected
          ? `Corrected medicine entry for ${formatDate(modalDate)} (${entryStatus}).`
          : `Marked ${formatDate(modalDate)} as ${entryStatus}.`
      );
      setModalDate(null);
      await loadTrackerData(selectedAthleteId);
    } finally {
      setSavingEntry(false);
    }
  }

  const activeWeekBounds = useMemo(
    () => getMondayToSundayBounds(weekAnchorDate),
    [weekAnchorDate]
  );

  async function handleGenerateReport(regenerate: boolean) {
    if (!selectedAthleteId) return;
    setGeneratingReport(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/medicine-tracker/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          athlete_id: selectedAthleteId,
          week_date: weekAnchorDate,
          admin_remarks: adminRemarks,
          regenerate,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(`Error: ${data.error}`);
        return;
      }
      setStatusMsg(
        data.alreadyExists
          ? `Report already exists for ${activeWeekBounds.weekStartDate} to ${activeWeekBounds.weekEndDate}. Click Regenerate to create a new version.`
          : `Weekly report v${data.report.version_number} saved!`
      );
      await loadTrackerData(selectedAthleteId);
      setSelectedReportId(data.report.id);
    } finally {
      setGeneratingReport(false);
    }
  }

  const activeReport =
    reports.find((r) => r.id === selectedReportId) ?? reports[0] ?? null;

  function downloadReportPdf(report: WeeklyReportRow) {
    if (!selectedAthlete) return;
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text("ATHLETIX PRO — Weekly Medicine Adherence Report", 14, 20);
    doc.setFontSize(10);
    doc.text(`Athlete: ${selectedAthlete.full_name}`, 14, 30);
    doc.text(
      `Week: ${formatDate(report.week_start_date)} to ${formatDate(report.week_end_date)} (v${report.version_number})`,
      14,
      36
    );
    doc.text(
      `Total Intake Days: ${report.total_intake_days} | Taken: ${report.taken_count} | Missed: ${report.missed_count} | Pending: ${report.pending_count} | Adherence: ${report.adherence_pct}%`,
      14,
      42
    );
    if (report.admin_remarks) {
      doc.text(`Admin Remarks: ${report.admin_remarks}`, 14, 48);
    }

    autoTable(doc, {
      startY: 56,
      head: [["Date", "Day", "Status", "Time", "Notes"]],
      body: (report.daily_history ?? []).map((d) => [
        formatDate(d.date),
        d.dayName,
        d.status,
        d.time ? d.time.slice(0, 5) : "—",
        d.notes || "—",
      ]),
    });

    doc.save(
      `${selectedAthlete.full_name.replace(/\s+/g, "_")}_Medicine_Week_${report.week_start_date}_v${report.version_number}.pdf`
    );
  }

  const adherenceComparisonData = useMemo(() => {
    return reports
      .filter((r) => r.is_latest)
      .slice(0, 8)
      .reverse()
      .map((r) => ({
        week: r.week_start_date.slice(5),
        adherence: Number(r.adherence_pct),
      }));
  }, [reports]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Pill className="w-6 h-6 text-[#C6FF45]" />
            Medicine Tracker
          </h1>
          <p className="text-sm text-[#90949E]">
            Monthly medicine intake calendar, entry corrections, and automated
            Monday–Sunday weekly adherence reports.
          </p>
        </div>

        <div className="w-full sm:w-64">
          <Select
            label="Select Athlete"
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

      {statusMsg && (
        <div className="rounded-xl border border-[#C6FF45]/40 bg-[#C6FF45]/10 px-4 py-3 text-sm text-[#C6FF45]">
          {statusMsg}
        </div>
      )}

      {/* Calendar + Intake History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold">
              {MONTH_NAMES[calMonth]} {calYear}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (calMonth === 0) {
                    setCalMonth(11);
                    setCalYear((y) => y - 1);
                  } else {
                    setCalMonth((m) => m - 1);
                  }
                }}
                className="p-2 rounded-lg border border-[#272B32] bg-[#191C22] hover:text-white text-[#90949E] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (calMonth === 11) {
                    setCalMonth(0);
                    setCalYear((y) => y + 1);
                  } else {
                    setCalMonth((m) => m + 1);
                  }
                }}
                className="p-2 rounded-lg border border-[#272B32] bg-[#191C22] hover:text-white text-[#90949E] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 text-xs mb-4 text-[#90949E]">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Taken
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-400" /> Missed
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Pending
            </span>
            <span className="ml-auto text-[11px]">Click any date to mark or edit</span>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-2 text-center text-xs font-medium text-[#90949E] mb-2">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-2">
            {calendarCells.map((cell, idx) => {
              if (!cell.dateStr || !cell.dayNum) {
                return <div key={`empty-${idx}`} className="h-14 rounded-xl" />;
              }
              const entry = logsByDate.get(cell.dateStr);
              let style =
                "border-[#272B32] bg-[#191C22] text-white hover:border-[#C6FF45]/60";
              if (entry?.status === "TAKEN") {
                style =
                  "border-emerald-500/50 bg-emerald-500/15 text-emerald-300";
              } else if (entry?.status === "MISSED") {
                style = "border-red-500/50 bg-red-500/15 text-red-300";
              } else if (entry?.status === "PENDING") {
                style = "border-amber-500/50 bg-amber-500/15 text-amber-300";
              }

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  disabled={!selectedAthleteId}
                  onClick={() => openDateModal(cell.dateStr!)}
                  className={`h-14 rounded-xl border p-1.5 flex flex-col items-center justify-between transition-all cursor-pointer ${style}`}
                >
                  <span className="text-xs font-semibold">{cell.dayNum}</span>
                  {entry && (
                    <span className="text-[10px] font-medium uppercase tracking-tight">
                      {entry.status}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </Card>

        {/* Complete Medicine Intake History */}
        <Card className="lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold">Medicine Intake History</h2>
            <Badge variant="lime">{logs.length} entries</Badge>
          </div>
          {loading ? (
            <p className="text-sm text-[#90949E]">Loading history...</p>
          ) : logs.length === 0 ? (
            <p className="text-sm text-[#90949E]">
              No medicine intake dates recorded for this athlete yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {logs.map((log) => (
                <div
                  key={log.id}
                  onClick={() => openDateModal(log.intake_date)}
                  className="flex items-center justify-between rounded-xl border border-[#272B32] bg-[#191C22] px-3.5 py-2.5 text-xs hover:border-[#3A404A] cursor-pointer"
                >
                  <div>
                    <p className="font-semibold text-white">
                      {formatDate(log.intake_date)} &bull;{" "}
                      {log.intake_time.slice(0, 5)}
                    </p>
                    <p className="text-[#90949E]">
                      {log.notes || "Click to edit/correct"}
                    </p>
                  </div>
                  <Badge
                    variant={
                      log.status === "TAKEN"
                        ? "success"
                        : log.status === "MISSED"
                          ? "danger"
                          : "warning"
                    }
                  >
                    {log.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Weekly Report Generator & Dashboard */}
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#272B32]">
          <div>
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <FileBarChart className="w-5 h-5 text-[#C6FF45]" />
              Weekly Report Generator &amp; Dashboard (Mon–Sun)
            </h2>
            <p className="text-xs text-[#90949E] mt-0.5">
              Selected Week: {formatDate(activeWeekBounds.weekStartDate)} to{" "}
              {formatDate(activeWeekBounds.weekEndDate)}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <Input
              label="Pick Any Date in Week"
              type="date"
              value={weekAnchorDate}
              onChange={(e) => setWeekAnchorDate(e.target.value)}
            />
            <Input
              label="Admin Remarks"
              value={adminRemarks}
              onChange={(e) => setAdminRemarks(e.target.value)}
              placeholder="Optional weekly note"
            />
            <div className="flex gap-2">
              <Button
                onClick={() => handleGenerateReport(false)}
                loading={generatingReport}
                disabled={!selectedAthleteId}
                className="flex-1"
              >
                Generate Report
              </Button>
              <Button
                variant="secondary"
                onClick={() => handleGenerateReport(true)}
                loading={generatingReport}
                disabled={!selectedAthleteId}
                title="Regenerate new version after corrections"
              >
                <RefreshCw className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        {activeReport ? (
          <div className="pt-5 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">
                  {selectedAthlete?.full_name} &bull;{" "}
                  {formatDate(activeReport.week_start_date)} –{" "}
                  {formatDate(activeReport.week_end_date)}
                </span>
                <Badge variant="lime">v{activeReport.version_number}</Badge>
                {activeReport.is_auto_generated && (
                  <Badge>Auto-Generated</Badge>
                )}
              </div>
              <Button
                variant="secondary"
                onClick={() => downloadReportPdf(activeReport)}
              >
                <Download className="w-4 h-4" />
                Download PDF
              </Button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="rounded-xl bg-[#191C22] p-3.5">
                <p className="text-[11px] text-[#90949E]">Total Intake Days</p>
                <p className="text-xl font-bold mt-1">
                  {activeReport.total_intake_days}
                </p>
              </div>
              <div className="rounded-xl bg-[#191C22] p-3.5">
                <p className="text-[11px] text-[#90949E]">Taken</p>
                <p className="text-xl font-bold mt-1 text-emerald-400">
                  {activeReport.taken_count}
                </p>
              </div>
              <div className="rounded-xl bg-[#191C22] p-3.5">
                <p className="text-[11px] text-[#90949E]">Missed</p>
                <p className="text-xl font-bold mt-1 text-red-400">
                  {activeReport.missed_count}
                </p>
              </div>
              <div className="rounded-xl bg-[#191C22] p-3.5">
                <p className="text-[11px] text-[#90949E]">Pending</p>
                <p className="text-xl font-bold mt-1 text-amber-400">
                  {activeReport.pending_count}
                </p>
              </div>
              <div className="rounded-xl bg-[#191C22] p-3.5">
                <p className="text-[11px] text-[#90949E]">Adherence %</p>
                <p className="text-xl font-bold mt-1 text-[#C6FF45]">
                  {activeReport.adherence_pct}%
                </p>
              </div>
            </div>

            {/* Daily History & Comparison Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <h3 className="text-sm font-semibold mb-3">
                  Daily Medicine Intake History
                </h3>
                <div className="space-y-2">
                  {(activeReport.daily_history ?? []).map((d) => (
                    <div
                      key={d.date}
                      className="flex items-center justify-between rounded-xl bg-[#191C22] px-3.5 py-2 text-xs"
                    >
                      <span>
                        <strong className="text-white">{d.dayName}</strong>{" "}
                        <span className="text-[#90949E]">
                          ({formatDate(d.date)})
                        </span>
                      </span>
                      <div className="flex items-center gap-2">
                        {d.time && (
                          <span className="text-[#90949E]">
                            {d.time.slice(0, 5)}
                          </span>
                        )}
                        <Badge
                          variant={
                            d.status === "TAKEN"
                              ? "success"
                              : d.status === "MISSED"
                                ? "danger"
                                : d.status === "PENDING"
                                  ? "warning"
                                  : "default"
                          }
                        >
                          {d.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold mb-3">
                  Weekly Adherence Comparison (%)
                </h3>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={adherenceComparisonData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#272B32" />
                      <XAxis dataKey="week" stroke="#90949E" fontSize={11} />
                      <YAxis
                        stroke="#90949E"
                        fontSize={11}
                        domain={[0, 100]}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#121419",
                          borderColor: "#272B32",
                          borderRadius: "12px",
                          color: "#fff",
                        }}
                      />
                      <Bar
                        dataKey="adherence"
                        fill="#C6FF45"
                        radius={[8, 8, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Previous Weekly Reports */}
            <div>
              <h3 className="text-sm font-semibold mb-3">
                Previous Weekly Reports &amp; Versions ({reports.length})
              </h3>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {reports.map((r) => (
                  <div
                    key={r.id}
                    onClick={() => setSelectedReportId(r.id)}
                    className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs cursor-pointer ${
                      r.id === activeReport.id
                        ? "border-[#C6FF45]/60 bg-[#C6FF45]/10"
                        : "border-[#272B32] bg-[#191C22]"
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-white">
                        {formatDate(r.week_start_date)} –{" "}
                        {formatDate(r.week_end_date)} (v{r.version_number})
                      </p>
                      <p className="text-[#90949E]">
                        {r.admin_remarks || "No remarks"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="lime">{r.adherence_pct}%</Badge>
                      {r.is_latest && <Badge>Latest</Badge>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-[#90949E] pt-5">
            No weekly reports generated yet for this athlete. Click{" "}
            <span className="text-[#C6FF45]">Generate Report</span> above.
          </p>
        )}
      </Card>

      {/* Date Marking / Correction Modal */}
      <Modal
        open={Boolean(modalDate)}
        onClose={() => setModalDate(null)}
        title={`Medicine Intake — ${modalDate ? formatDate(modalDate) : ""}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveEntry} className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { key: "TAKEN", label: "Taken", icon: CheckCircle2, cls: "border-emerald-500 bg-emerald-500/20 text-emerald-300" },
                { key: "MISSED", label: "Missed", icon: XCircle, cls: "border-red-500 bg-red-500/20 text-red-300" },
                { key: "PENDING", label: "Pending", icon: Clock, cls: "border-amber-500 bg-amber-500/20 text-amber-300" },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const selected = entryStatus === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setEntryStatus(opt.key)}
                  className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-xs font-semibold cursor-pointer transition-all ${
                    selected
                      ? opt.cls
                      : "border-[#272B32] bg-[#191C22] text-[#90949E]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {opt.label}
                </button>
              );
            })}
          </div>

          <Input
            label="Intake Time"
            type="time"
            required
            value={entryTime}
            onChange={(e) => setEntryTime(e.target.value)}
          />
          <Input
            label="Admin Notes / Correction Reason"
            value={entryNotes}
            onChange={(e) => setEntryNotes(e.target.value)}
            placeholder="e.g. Verified morning dose"
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalDate(null)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingEntry}>
              Save Entry
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
