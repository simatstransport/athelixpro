"use client";

import React, { useEffect, useState } from "react";
import {
  Dumbbell,
  Sparkles,
  Plus,
  Trash2,
  CheckCircle2,
  Search,
  AlertTriangle,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import type {
  Athlete,
  Exercise,
  FitnessGoal,
  MuscleGroup,
  TrainingExperience,
} from "@/types/database";
import {
  generateWorkoutDraft,
  type WorkoutDayDraft,
} from "@/lib/calculations/workout-generator";
import {
  Card,
  Button,
  Input,
  Select,
  Badge,
  Modal,
} from "@/components/shared/ui";

type TabKey = "CREATE" | "LIBRARY" | "PLANS";

const MUSCLE_GROUPS: MuscleGroup[] = [
  "CHEST",
  "BACK",
  "SHOULDERS",
  "BICEPS",
  "TRICEPS",
  "LEGS",
  "CORE",
  "CARDIO",
];

export default function AdminWorkoutsPage() {
  const [tab, setTab] = useState<TabKey>("CREATE");
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [plans, setPlans] = useState<
    { id: string; title: string; status: string; athlete_id: string; training_days_per_week: number }[]
  >([]);

  const [selectedAthleteId, setSelectedAthleteId] = useState("");
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoal>("MUSCLE_HYPERTROPHY");
  const [experience, setExperience] = useState<TrainingExperience>("INTERMEDIATE");
  const [daysPerWeek, setDaysPerWeek] = useState(5);
  const [durationMin, setDurationMin] = useState(60);
  const [planTitle, setPlanTitle] = useState("Personalized Daily Workout Plan");
  const [trainingSplit, setTrainingSplit] = useState("Push / Pull / Legs");
  const [days, setDays] = useState<WorkoutDayDraft[]>([]);
  const [activeDayIdx, setActiveDayIdx] = useState(0);
  const [requiresInjuryReview, setRequiresInjuryReview] = useState(false);

  const [exSearch, setExSearch] = useState("");
  const [exGroupFilter, setExGroupFilter] = useState<string>("ALL");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [customExModal, setCustomExModal] = useState(false);
  const [customEx, setCustomEx] = useState({
    name: "",
    muscle_group: "CHEST" as MuscleGroup,
    equipment: "DUMBBELL",
    difficulty_level: "INTERMEDIATE" as TrainingExperience,
    instructions: "",
    default_sets: "3",
    default_reps: "8-12",
    default_rest_sec: "90",
  });

  async function loadAll() {
    const [athRes, wkRes] = await Promise.all([
      fetch("/api/athletes"),
      fetch("/api/workouts"),
    ]);
    const athData = await athRes.json();
    const wkData = await wkRes.json();
    const list = (athData.athletes ?? []).filter((a: Athlete) => !a.is_archived);
    setAthletes(list);
    setExercises(wkData.exercises ?? []);
    setPlans(wkData.plans ?? []);
    if (list.length > 0 && !selectedAthleteId) {
      selectAthlete(list[0]);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function selectAthlete(a: Athlete) {
    setSelectedAthleteId(a.id);
    setFitnessGoal(a.fitness_goal);
    setExperience(a.fitness_experience);
    setDaysPerWeek(a.training_days_per_week || 5);
    setDurationMin(a.session_duration_min || 60);
    setPlanTitle(`${a.full_name} — Daily Workout Program`);
  }

  const selectedAthlete = athletes.find((a) => a.id === selectedAthleteId);

  function handleGenerateDraft() {
    if (!selectedAthlete) return;
    const draft = generateWorkoutDraft({
      exercises,
      fitnessGoal,
      trainingExperience: experience,
      trainingDaysPerWeek: daysPerWeek,
      sessionDurationMin: durationMin,
      availableEquipment: selectedAthlete.available_equipment ?? [
        "BARBELL",
        "DUMBBELL",
        "CABLE",
        "MACHINE",
        "BODYWEIGHT",
      ],
      injuriesRestrictions: selectedAthlete.injuries_restrictions ?? "",
    });
    setTrainingSplit(draft.trainingSplit);
    setDays(draft.days);
    setRequiresInjuryReview(draft.requiresInjuryReview);
    setActiveDayIdx(0);
    setStatusMsg(draft.disclaimer);
  }

  function addExerciseToDay(ex: Exercise) {
    if (days.length === 0) return;
    setDays((prev) =>
      prev.map((d, idx) =>
        idx === activeDayIdx
          ? {
              ...d,
              isRestDay: false,
              exercises: [
                ...d.exercises,
                {
                  exerciseId: ex.id,
                  exerciseName: ex.name,
                  muscleGroup: ex.muscle_group,
                  equipment: ex.equipment,
                  sets: ex.default_sets,
                  repRange: ex.default_reps,
                  restSeconds: ex.default_rest_sec,
                  sortOrder: d.exercises.length + 1,
                  coachingInstructions: ex.instructions,
                },
              ],
            }
          : d
      )
    );
  }

  function removeExerciseFromDay(dayIdx: number, exIdx: number) {
    setDays((prev) =>
      prev.map((d, idx) =>
        idx === dayIdx
          ? { ...d, exercises: d.exercises.filter((_, i) => i !== exIdx) }
          : d
      )
    );
  }

  function moveExercise(dayIdx: number, exIdx: number, dir: -1 | 1) {
    setDays((prev) =>
      prev.map((d, idx) => {
        if (idx !== dayIdx) return d;
        const nextIdx = exIdx + dir;
        if (nextIdx < 0 || nextIdx >= d.exercises.length) return d;
        const copy = [...d.exercises];
        [copy[exIdx], copy[nextIdx]] = [copy[nextIdx], copy[exIdx]];
        return { ...d, exercises: copy };
      })
    );
  }

  async function savePlan(publishImmediately: boolean) {
    if (!selectedAthlete || days.length === 0) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/workouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          athleteId: selectedAthlete.id,
          title: planTitle,
          fitnessGoal,
          trainingExperience: experience,
          trainingDaysPerWeek: daysPerWeek,
          sessionDurationMin: durationMin,
          availableEquipment: selectedAthlete.available_equipment,
          trainingSplit,
          days,
          publishImmediately,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(`Error: ${data.error}`);
        return;
      }
      setStatusMsg(
        publishImmediately
          ? "Workout plan approved & assigned to athlete!"
          : "Workout plan saved as DRAFT."
      );
      await loadAll();
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateCustomExercise(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/workouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CREATE_EXERCISE", ...customEx }),
    });
    if (res.ok) {
      setCustomExModal(false);
      await loadAll();
    }
  }

  const filteredExercises = exercises.filter((ex) => {
    if (exGroupFilter !== "ALL" && ex.muscle_group !== exGroupFilter) return false;
    return ex.name.toLowerCase().includes(exSearch.toLowerCase());
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Workout Management
          </h1>
          <p className="text-sm text-[#90949E]">
            Personalized daily workout builder, exercise library, and
            version-controlled assignments.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["CREATE", "LIBRARY", "PLANS"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                tab === t
                  ? "bg-[#C6FF45] text-[#08090B] font-semibold"
                  : "bg-[#121419] border border-[#272B32] text-[#90949E] hover:text-white"
              }`}
            >
              {t === "CREATE"
                ? "Create Workout Plan"
                : t === "LIBRARY"
                  ? "Exercise Library"
                  : "Assigned Plans"}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-[#C6FF45]/40 bg-[#C6FF45]/10 px-4 py-3 text-sm text-[#C6FF45]">
          {statusMsg}
        </div>
      )}

      {tab === "CREATE" && (
        <>
          <Card>
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
              <Select
                label="Select Athlete"
                value={selectedAthleteId}
                onChange={(e) => {
                  const found = athletes.find((a) => a.id === e.target.value);
                  if (found) selectAthlete(found);
                }}
              >
                {athletes.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.full_name}
                  </option>
                ))}
              </Select>
              <Select
                label="Fitness Goal"
                value={fitnessGoal}
                onChange={(e) => setFitnessGoal(e.target.value as FitnessGoal)}
              >
                <option value="MUSCLE_HYPERTROPHY">Muscle Hypertrophy</option>
                <option value="FAT_LOSS">Fat Loss</option>
                <option value="STRENGTH_DEVELOPMENT">Strength Development</option>
                <option value="LEAN_MUSCLE_DEVELOPMENT">Lean Muscle</option>
                <option value="GENERAL_FITNESS">General Fitness</option>
                <option value="ENDURANCE">Endurance</option>
                <option value="ATHLETIC_PERFORMANCE">Athletic Performance</option>
                <option value="MAINTENANCE">Maintenance</option>
              </Select>
              <Select
                label="Experience"
                value={experience}
                onChange={(e) =>
                  setExperience(e.target.value as TrainingExperience)
                }
              >
                <option value="BEGINNER">Beginner</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="ADVANCED">Advanced</option>
              </Select>
              <Input
                label="Days / Week"
                type="number"
                min={1}
                max={7}
                value={daysPerWeek}
                onChange={(e) => setDaysPerWeek(Number(e.target.value))}
              />
              <Input
                label="Duration (min)"
                type="number"
                min={15}
                max={180}
                value={durationMin}
                onChange={(e) => setDurationMin(Number(e.target.value))}
              />
              <div className="flex items-end">
                <Button
                  className="w-full"
                  onClick={handleGenerateDraft}
                  disabled={!selectedAthlete}
                >
                  <Sparkles className="w-4 h-4" />
                  Generate Draft
                </Button>
              </div>
            </div>

            {requiresInjuryReview && selectedAthlete?.injuries_restrictions && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Recorded restrictions ({selectedAthlete.injuries_restrictions})
                were screened. Coach/professional review is required before
                publishing.
              </div>
            )}
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-4">
              <Card>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <Input
                    value={planTitle}
                    onChange={(e) => setPlanTitle(e.target.value)}
                    className="font-semibold"
                  />
                  <div className="flex gap-2 shrink-0">
                    <Button
                      variant="secondary"
                      loading={saving}
                      disabled={days.length === 0}
                      onClick={() => savePlan(false)}
                    >
                      Save Draft
                    </Button>
                    <Button
                      loading={saving}
                      disabled={days.length === 0}
                      onClick={() => savePlan(true)}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Approve &amp; Assign
                    </Button>
                  </div>
                </div>

                {days.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#272B32] p-10 text-center text-sm text-[#90949E]">
                    Click <span className="text-[#C6FF45]">Generate Draft</span>{" "}
                    to build an athlete-specific 7-day schedule.
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                      {days.map((d, idx) => (
                        <button
                          key={d.dayOfWeek}
                          type="button"
                          onClick={() => setActiveDayIdx(idx)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                            activeDayIdx === idx
                              ? "bg-[#C6FF45] text-[#08090B] font-semibold"
                              : "bg-[#191C22] text-[#90949E] hover:text-white"
                          }`}
                        >
                          {d.dayName.slice(0, 3)}
                          {d.isRestDay ? " (Rest)" : ""}
                        </button>
                      ))}
                    </div>

                    {days[activeDayIdx] && (
                      <div className="rounded-xl border border-[#272B32] bg-[#191C22] p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="font-semibold text-sm">
                              {days[activeDayIdx].dayName} &mdash;{" "}
                              {days[activeDayIdx].trainingTitle}
                            </h4>
                            <p className="text-xs text-[#90949E]">
                              {days[activeDayIdx].warmupNotes}
                            </p>
                          </div>
                          <Badge variant={days[activeDayIdx].isRestDay ? "default" : "lime"}>
                            {days[activeDayIdx].isRestDay
                              ? "Recovery"
                              : `${days[activeDayIdx].exercises.length} exercises`}
                          </Badge>
                        </div>

                        {days[activeDayIdx].exercises.map((ex, exIdx) => (
                          <div
                            key={`${ex.exerciseId}-${exIdx}`}
                            className="flex items-center justify-between rounded-xl bg-[#121419] px-3.5 py-2.5 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-white">
                                {exIdx + 1}. {ex.exerciseName}
                              </p>
                              <p className="text-[#90949E]">
                                {ex.muscleGroup} &bull; {ex.sets} sets &times;{" "}
                                {ex.repRange} &bull; Rest {ex.restSeconds}s
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => moveExercise(activeDayIdx, exIdx, -1)}
                                className="p-1 text-[#90949E] hover:text-white cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveExercise(activeDayIdx, exIdx, 1)}
                                className="p-1 text-[#90949E] hover:text-white cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  removeExerciseFromDay(activeDayIdx, exIdx)
                                }
                                className="p-1 text-[#90949E] hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            </div>

            {/* Quick Exercise Picker */}
            <div className="lg:col-span-5">
              <Card>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold">
                    Add Exercises to{" "}
                    {days[activeDayIdx]?.dayName ?? "Selected Day"}
                  </h3>
                  <Button
                    variant="secondary"
                    className="py-1.5 px-2.5 text-xs"
                    onClick={() => setCustomExModal(true)}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Custom
                  </Button>
                </div>

                <div className="flex gap-2 mb-3">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[#90949E] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={exSearch}
                      onChange={(e) => setExSearch(e.target.value)}
                      placeholder="Search exercises..."
                      className="w-full rounded-xl border border-[#272B32] bg-[#191C22] pl-8 pr-3 py-2 text-xs text-white"
                    />
                  </div>
                  <Select
                    value={exGroupFilter}
                    onChange={(e) => setExGroupFilter(e.target.value)}
                    className="py-2 text-xs"
                  >
                    <option value="ALL">All Muscles</option>
                    {MUSCLE_GROUPS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="max-h-[460px] overflow-y-auto space-y-2 pr-1">
                  {filteredExercises.map((ex) => (
                    <div
                      key={ex.id}
                      className="flex items-center justify-between rounded-xl border border-[#272B32] bg-[#191C22] p-3"
                    >
                      <div>
                        <p className="text-xs font-semibold text-white">
                          {ex.name}
                        </p>
                        <p className="text-[11px] text-[#90949E]">
                          {ex.muscle_group} &bull; {ex.equipment} &bull;{" "}
                          {ex.default_sets}&times;{ex.default_reps}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        className="px-2.5 py-1.5 text-xs"
                        disabled={days.length === 0}
                        onClick={() => addExerciseToDay(ex)}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </>
      )}

      {tab === "LIBRARY" && (
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold flex items-center gap-2">
              <Dumbbell className="w-4 h-4 text-[#C6FF45]" />
              Exercise Library ({exercises.length})
            </h3>
            <Button onClick={() => setCustomExModal(true)}>
              <Plus className="w-4 h-4" />
              Add Custom Exercise
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {exercises.map((ex) => (
              <div
                key={ex.id}
                className="rounded-xl border border-[#272B32] bg-[#191C22] p-4"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-sm">{ex.name}</span>
                  <Badge variant="lime">{ex.muscle_group}</Badge>
                </div>
                <p className="text-xs text-[#90949E] mb-2">
                  {ex.equipment} &bull; {ex.difficulty_level} &bull;{" "}
                  {ex.default_sets} sets &times; {ex.default_reps}
                </p>
                <p className="text-xs text-[#90949E] line-clamp-2">
                  {ex.instructions}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === "PLANS" && (
        <Card>
          <h3 className="text-base font-semibold mb-4">
            All Workout Plans ({plans.length})
          </h3>
          <div className="space-y-2.5">
            {plans.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl bg-[#191C22] px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold">{p.title}</p>
                  <p className="text-xs text-[#90949E]">
                    {p.training_days_per_week} training days/week
                  </p>
                </div>
                <Badge variant={p.status === "APPROVED" ? "lime" : "default"}>
                  {p.status}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Modal
        open={customExModal}
        onClose={() => setCustomExModal(false)}
        title="Add Custom Exercise"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateCustomExercise} className="space-y-3">
          <Input
            label="Exercise Name *"
            required
            value={customEx.name}
            onChange={(e) => setCustomEx({ ...customEx, name: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Muscle Group"
              value={customEx.muscle_group}
              onChange={(e) =>
                setCustomEx({
                  ...customEx,
                  muscle_group: e.target.value as MuscleGroup,
                })
              }
            >
              {MUSCLE_GROUPS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Select>
            <Input
              label="Equipment"
              value={customEx.equipment}
              onChange={(e) =>
                setCustomEx({ ...customEx, equipment: e.target.value })
              }
            />
            <Input
              label="Default Sets"
              type="number"
              value={customEx.default_sets}
              onChange={(e) =>
                setCustomEx({ ...customEx, default_sets: e.target.value })
              }
            />
            <Input
              label="Default Reps"
              value={customEx.default_reps}
              onChange={(e) =>
                setCustomEx({ ...customEx, default_reps: e.target.value })
              }
            />
          </div>
          <Input
            label="Coaching Instructions"
            value={customEx.instructions}
            onChange={(e) =>
              setCustomEx({ ...customEx, instructions: e.target.value })
            }
          />
          <div className="flex justify-end gap-2 pt-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCustomExModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Exercise</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
