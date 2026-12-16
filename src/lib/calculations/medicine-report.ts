export type MedicineStatus = "TAKEN" | "MISSED" | "PENDING";

export interface MedicineIntakeRecord {
  id: string;
  athlete_id: string;
  intake_date: string; // YYYY-MM-DD
  intake_time: string;
  status: MedicineStatus;
  notes: string;
  admin_id: string;
  updated_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface DailyMedicineHistoryItem {
  date: string;
  dayName: string;
  status: MedicineStatus | "UNRECORDED";
  time: string | null;
  notes: string;
}

export interface ComputedWeeklyMedicineReport {
  weekStartDate: string;
  weekEndDate: string;
  totalIntakeDays: number;
  takenCount: number;
  missedCount: number;
  pendingCount: number;
  adherencePct: number;
  dailyHistory: DailyMedicineHistoryItem[];
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Given any YYYY-MM-DD date string, returns Monday..Sunday YYYY-MM-DD bounds.
 */
export function getMondayToSundayBounds(dateStr: string): {
  weekStartDate: string;
  weekEndDate: string;
} {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(dt);
  monday.setUTCDate(dt.getUTCDate() + diffToMonday);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);

  return {
    weekStartDate: monday.toISOString().slice(0, 10),
    weekEndDate: sunday.toISOString().slice(0, 10),
  };
}

/**
 * Returns the previous completed Monday..Sunday week relative to `todayStr` (YYYY-MM-DD).
 */
export function getPreviousCompletedWeekBounds(todayStr: string): {
  weekStartDate: string;
  weekEndDate: string;
} {
  const { weekStartDate } = getMondayToSundayBounds(todayStr);
  const [y, m, d] = weekStartDate.split("-").map(Number);
  const prevMonday = new Date(Date.UTC(y, m - 1, d - 7));
  const prevSunday = new Date(Date.UTC(y, m - 1, d - 1));
  return {
    weekStartDate: prevMonday.toISOString().slice(0, 10),
    weekEndDate: prevSunday.toISOString().slice(0, 10),
  };
}

export function computeWeeklyMedicineReport(
  weekStartDate: string,
  logs: MedicineIntakeRecord[]
): ComputedWeeklyMedicineReport {
  const { weekStartDate: monStr, weekEndDate: sunStr } =
    getMondayToSundayBounds(weekStartDate);
  const [y, m, d] = monStr.split("-").map(Number);
  const byDate = new Map(logs.map((l) => [l.intake_date, l]));

  const dailyHistory: DailyMedicineHistoryItem[] = [];
  let takenCount = 0;
  let missedCount = 0;
  let pendingCount = 0;

  for (let i = 0; i < 7; i++) {
    const cur = new Date(Date.UTC(y, m - 1, d + i));
    const dateIso = cur.toISOString().slice(0, 10);
    const log = byDate.get(dateIso);
    const status = log?.status ?? "UNRECORDED";

    if (status === "TAKEN") takenCount++;
    else if (status === "MISSED") missedCount++;
    else if (status === "PENDING") pendingCount++;

    dailyHistory.push({
      date: dateIso,
      dayName: DAY_NAMES[cur.getUTCDay()],
      status,
      time: log?.intake_time ?? null,
      notes: log?.notes ?? "",
    });
  }

  const totalIntakeDays = takenCount + missedCount + pendingCount;
  const adherencePct =
    totalIntakeDays > 0
      ? Number(((takenCount / totalIntakeDays) * 100).toFixed(2))
      : 0;

  return {
    weekStartDate: monStr,
    weekEndDate: sunStr,
    totalIntakeDays,
    takenCount,
    missedCount,
    pendingCount,
    adherencePct,
    dailyHistory,
  };
}
