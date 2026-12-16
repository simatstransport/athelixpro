"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Dumbbell } from "lucide-react";
import { Card, Button, Badge, EmptyState } from "@/components/shared/ui";
import { ProgrammeCompletionGate } from "@/components/onboarding/ProgrammeCompletionGate";

interface Assignment {
  id: string;
  exercise_id: string;
  sets: number;
  rep_range: string;
  rest_seconds: number;
  coaching_instructions: string;
  exercises?: {
    name: string;
    muscle_group: string;
    instructions: string;
  } | null;
}

interface WorkoutDay {
  id: string;
  day_of_week: number;
  day_name: string;
  training_title: string;
  target_muscle_groups: string[];
  is_rest_day: boolean;
  workout_exercise_assignments: Assignment[];
}

export default function ClientWorkoutsPage() {
  const [athleteId, setAthleteId] = useState<string | null>(null);
  const [days, setDays] = useState<WorkoutDay[]>([]);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [perf, setPerf] = useState<
    Record<string, { weight: string; reps: string; completed: boolean }>
  >({});
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const athRes = await fetch("/api/athletes");
        const athData = await athRes.json();
        const me = athData.athletes?.[0];
        if (!me) return;
        setAthleteId(me.id);

        const wkRes = await fetch(`/api/workouts?athleteId=${me.id}`);
        const wkData = await wkRes.json();
        const approved = (wkData.plans ?? []).find(
          (p: { status: string }) => p.status === "APPROVED"
        );
        const version = approved?.workout_plan_versions?.[0];
        const sortedDays = [...(version?.workout_days ?? [])].sort(
          (a: WorkoutDay, b: WorkoutDay) => a.day_of_week - b.day_of_week
        );
        setDays(sortedDays);

        // Default to today's weekday (Mon=1 .. Sun=7)
        const jsDay = new Date().getDay();
        const isoDay = jsDay === 0 ? 7 : jsDay;
        const todayIdx = sortedDays.findIndex(
          (d: WorkoutDay) => d.day_of_week === isoDay
        );
        if (todayIdx >= 0) setSelectedDayIdx(todayIdx);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const currentDay = days[selectedDayIdx];
  const assignments = currentDay?.workout_exercise_assignments ?? [];
  const completedCount = assignments.filter(
    (a) => perf[a.id]?.completed
  ).length;

  async function handleFinishWorkout() {
    if (!athleteId || !currentDay) return;
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/workouts/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          athleteId,
          workoutDayId: currentDay.id,
          trainingTitle: currentDay.training_title,
          exercises: assignments.map((a) => ({
            assignmentId: a.id,
            exerciseId: a.exercise_id,
            plannedSets: a.sets,
            completedSets: perf[a.id]?.completed ? a.sets : 0,
            plannedReps: a.rep_range,
            actualReps: perf[a.id]?.reps || a.rep_range,
            weightLiftedKg: Number(perf[a.id]?.weight || 0),
            isCompleted: Boolean(perf[a.id]?.completed),
          })),
        }),
      });
      if (res.ok) {
        setSavedMsg("Workout session logged! Great work.");
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-[#90949E]">Loading your workout...</p>;
  }

  return (
    <ProgrammeCompletionGate programme="WORKOUT" title="Workout Plan">
      <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">My Daily Workout</h1>
        <p className="text-xs text-[#90949E]">
          Tap exercises to mark complete and record actual weight &amp; reps.
        </p>
      </div>

      {days.length === 0 ? (
        <EmptyState
          icon={Dumbbell}
          title="No approved workout plan yet"
          description="Your coach has not published your personalized training schedule yet."
        />
      ) : (
        <>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {days.map((d, idx) => (
              <button
                key={d.id}
                onClick={() => setSelectedDayIdx(idx)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium shrink-0 cursor-pointer ${
                  selectedDayIdx === idx
                    ? "bg-[#C6FF45] text-[#08090B] font-semibold"
                    : "bg-[#121419] border border-[#272B32] text-[#90949E]"
                }`}
              >
                {d.day_name.slice(0, 3)}
              </button>
            ))}
          </div>

          {currentDay && (
            <Card>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-base font-semibold">
                    {currentDay.training_title}
                  </h2>
                  <p className="text-xs text-[#90949E]">
                    {currentDay.day_name} &bull;{" "}
                    {currentDay.is_rest_day
                      ? "Rest & Recovery"
                      : `${completedCount} of ${assignments.length} exercises completed`}
                  </p>
                </div>
                {!currentDay.is_rest_day && (
                  <Badge variant="lime">
                    {completedCount}/{assignments.length}
                  </Badge>
                )}
              </div>

              {savedMsg && (
                <div className="mb-3 rounded-xl border border-[#C6FF45]/40 bg-[#C6FF45]/10 px-3 py-2 text-xs text-[#C6FF45]">
                  {savedMsg}
                </div>
              )}

              {currentDay.is_rest_day ? (
                <p className="text-sm text-[#90949E] py-4">
                  Rest day! Focus on hydration, sleep, and light mobility.
                </p>
              ) : (
                <div className="space-y-3">
                  {assignments.map((a) => {
                    const state = perf[a.id] ?? {
                      weight: "",
                      reps: a.rep_range,
                      completed: false,
                    };
                    return (
                      <div
                        key={a.id}
                        className={`rounded-xl border p-3.5 transition-colors ${
                          state.completed
                            ? "border-[#C6FF45]/50 bg-[#C6FF45]/5"
                            : "border-[#272B32] bg-[#191C22]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div>
                            <p className="text-sm font-semibold text-white">
                              {a.exercises?.name ?? "Exercise"}
                            </p>
                            <p className="text-xs text-[#90949E]">
                              {a.sets} sets &times; {a.rep_range} &bull; Rest{" "}
                              {a.rest_seconds}s
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setPerf((p) => ({
                                ...p,
                                [a.id]: { ...state, completed: !state.completed },
                              }))
                            }
                            className={`p-1.5 rounded-lg border cursor-pointer ${
                              state.completed
                                ? "bg-[#C6FF45] text-[#08090B] border-[#C6FF45]"
                                : "border-[#272B32] text-[#90949E]"
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2 mt-2">
                          <input
                            type="number"
                            placeholder="Weight (kg)"
                            value={state.weight}
                            onChange={(e) =>
                              setPerf((p) => ({
                                ...p,
                                [a.id]: { ...state, weight: e.target.value },
                              }))
                            }
                            className="rounded-lg border border-[#272B32] bg-[#121419] px-2.5 py-1.5 text-xs text-white"
                          />
                          <input
                            type="text"
                            placeholder="Actual reps"
                            value={state.reps}
                            onChange={(e) =>
                              setPerf((p) => ({
                                ...p,
                                [a.id]: { ...state, reps: e.target.value },
                              }))
                            }
                            className="rounded-lg border border-[#272B32] bg-[#121419] px-2.5 py-1.5 text-xs text-white"
                          />
                        </div>
                      </div>
                    );
                  })}

                  <Button
                    onClick={handleFinishWorkout}
                    loading={saving}
                    className="w-full"
                  >
                    Finish &amp; Log Workout
                  </Button>
                </div>
              )}
            </Card>
          )}
        </>
      )}
      </div>
    </ProgrammeCompletionGate>
  );
}
