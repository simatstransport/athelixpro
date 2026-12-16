"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Plus,
  Search,
  Archive,
  ChevronRight,
  Utensils,
  Dumbbell,
  Trash2,
} from "lucide-react";
import type { Athlete } from "@/types/database";
import {
  Card,
  Button,
  Input,
  Select,
  Modal,
  Badge,
  EmptyState,
  SkeletonCard,
} from "@/components/shared/ui";
import { calculateAge, formatCurrencyINR } from "@/lib/utils";
import { AdminAssessmentsPanel } from "@/components/athletes/AdminAssessmentsPanel";

const INITIAL_FORM = {
  full_name: "",
  date_of_birth: "",
  sex: "MALE",
  height_cm: "172",
  current_weight_kg: "70",
  fitness_experience: "BEGINNER",
  activity_level: "MODERATE",
  fitness_goal: "MUSCLE_HYPERTROPHY",
  food_preference: "NON_VEGETARIAN",
  allow_eggs: true,
  allow_dairy: true,
  food_allergies: "",
  food_restrictions: "",
  daily_food_budget_inr: "250",
  budget_tier: "MODERATE",
  contact_phone: "",
  contact_email: "",
  emergency_contact_name: "",
  emergency_contact_phone: "",
  injuries_restrictions: "",
  training_days_per_week: "5",
  session_duration_min: "60",
};

export default function AdminAthletesPage() {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [viewTab, setViewTab] = useState<"ROSTER" | "ASSESSMENTS">("ROSTER");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Athlete | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(INITIAL_FORM);

  async function loadAthletes() {
    setLoading(true);
    try {
      const res = await fetch("/api/athletes");
      const data = await res.json();
      setAthletes(data.athletes ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAthletes();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/athletes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          date_of_birth: form.date_of_birth || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to add athlete");
        return;
      }
      setModalOpen(false);
      setForm(INITIAL_FORM);
      await loadAthletes();
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleArchive(athlete: Athlete) {
    await fetch(`/api/athletes/${athlete.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_archived: !athlete.is_archived }),
    });
    await loadAthletes();
  }

  async function handleDeleteAthlete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/athletes/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setDeleteTarget(null);
        await loadAthletes();
      }
    } finally {
      setDeleting(false);
    }
  }

  const filtered = athletes.filter((a) => {
    if (!showArchived && a.is_archived) return false;
    if (showArchived && !a.is_archived) return false;
    const q = search.toLowerCase();
    return (
      a.full_name.toLowerCase().includes(q) ||
      a.fitness_goal.toLowerCase().includes(q) ||
      a.food_preference.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Athlete Management
          </h1>
          <p className="text-sm text-[#90949E]">
            Individual athlete profiles, nutrition preferences, and training
            configurations.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={viewTab === "ROSTER" ? "primary" : "secondary"}
            onClick={() => setViewTab("ROSTER")}
          >
            Athlete Roster
          </Button>
          <Button
            variant={viewTab === "ASSESSMENTS" ? "primary" : "secondary"}
            onClick={() => setViewTab("ASSESSMENTS")}
          >
            Assessments &amp; Onboarding
          </Button>
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            Add Athlete
          </Button>
        </div>
      </div>

      {viewTab === "ASSESSMENTS" ? (
        <AdminAssessmentsPanel />
      ) : (
        <>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#90949E] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search athletes by name, goal, or diet preference..."
            className="w-full rounded-xl border border-[#272B32] bg-[#121419] pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-[#5E636E] focus:border-[#C6FF45] focus:outline-none"
          />
        </div>
        <Button
          variant={showArchived ? "primary" : "secondary"}
          onClick={() => setShowArchived((v) => !v)}
        >
          <Archive className="w-4 h-4" />
          {showArchived ? "Viewing Archived" : "Show Archived"}
        </Button>
      </div>

      {/* List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No athletes found"
          description="Add your first athlete to start generating Tamil Nadu diet plans and daily workout schedules."
          action={
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" />
              Add Athlete
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((athlete) => {
            const age = calculateAge(athlete.date_of_birth);
            return (
              <Card
                key={athlete.id}
                className="flex flex-col justify-between hover:border-[#3A404A] transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <h3 className="font-semibold text-base text-white">
                        {athlete.full_name}
                      </h3>
                      <p className="text-xs text-[#90949E] mt-0.5">
                        {age ? `${age} yrs • ` : ""}
                        {athlete.current_weight_kg
                          ? `${athlete.current_weight_kg} kg • `
                          : ""}
                        {athlete.height_cm ? `${athlete.height_cm} cm` : ""}
                      </p>
                    </div>
                    <Badge variant="lime">
                      {athlete.fitness_experience}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap gap-1.5 mb-4">
                    <Badge>{athlete.fitness_goal.replace(/_/g, " ")}</Badge>
                    <Badge variant="success">
                      {athlete.food_preference.replace(/_/g, " ")}
                    </Badge>
                    <Badge>
                      {formatCurrencyINR(athlete.daily_food_budget_inr)}/day
                    </Badge>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#272B32] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/admin/diet?athleteId=${athlete.id}`}
                      className="p-2 rounded-lg bg-[#191C22] text-[#90949E] hover:text-[#C6FF45]"
                      title="Diet Plan"
                    >
                      <Utensils className="w-4 h-4" />
                    </Link>
                    <Link
                      href={`/admin/workouts?athleteId=${athlete.id}`}
                      className="p-2 rounded-lg bg-[#191C22] text-[#90949E] hover:text-[#C6FF45]"
                      title="Workout Plan"
                    >
                      <Dumbbell className="w-4 h-4" />
                    </Link>
                    <button
                      onClick={() => handleToggleArchive(athlete)}
                      className="p-2 rounded-lg bg-[#191C22] text-[#90949E] hover:text-amber-400 cursor-pointer"
                      title={athlete.is_archived ? "Unarchive" : "Archive"}
                    >
                      <Archive className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(athlete)}
                      className="p-2 rounded-lg bg-[#191C22] text-[#90949E] hover:text-red-400 cursor-pointer"
                      title="Delete Athlete & Account"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <Link
                    href={`/admin/athletes/${athlete.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C6FF45] hover:underline"
                  >
                    Open Profile
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add Athlete Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add New Athlete Profile"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full Name *"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              placeholder="e.g. Karthik Subramanian"
            />
            <Input
              label="Date of Birth"
              type="date"
              value={form.date_of_birth}
              onChange={(e) =>
                setForm({ ...form, date_of_birth: e.target.value })
              }
            />
            <Select
              label="Sex (for BMR calculation)"
              value={form.sex}
              onChange={(e) => setForm({ ...form, sex: e.target.value })}
            >
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
              <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
            </Select>
            <Input
              label="Height (cm)"
              type="number"
              step="0.1"
              value={form.height_cm}
              onChange={(e) => setForm({ ...form, height_cm: e.target.value })}
            />
            <Input
              label="Current Weight (kg)"
              type="number"
              step="0.1"
              value={form.current_weight_kg}
              onChange={(e) =>
                setForm({ ...form, current_weight_kg: e.target.value })
              }
            />
            <Select
              label="Fitness Experience"
              value={form.fitness_experience}
              onChange={(e) =>
                setForm({ ...form, fitness_experience: e.target.value })
              }
            >
              <option value="BEGINNER">Beginner</option>
              <option value="INTERMEDIATE">Intermediate</option>
              <option value="ADVANCED">Advanced</option>
            </Select>
            <Select
              label="Activity Level"
              value={form.activity_level}
              onChange={(e) =>
                setForm({ ...form, activity_level: e.target.value })
              }
            >
              <option value="SEDENTARY">Sedentary</option>
              <option value="LIGHT">Lightly Active</option>
              <option value="MODERATE">Moderately Active</option>
              <option value="ACTIVE">Very Active</option>
              <option value="VERY_ACTIVE">Athlete / Extra Active</option>
            </Select>
            <Select
              label="Fitness Goal"
              value={form.fitness_goal}
              onChange={(e) =>
                setForm({ ...form, fitness_goal: e.target.value })
              }
            >
              <option value="MUSCLE_HYPERTROPHY">Muscle Hypertrophy</option>
              <option value="FAT_LOSS">Fat Loss</option>
              <option value="STRENGTH_DEVELOPMENT">Strength Development</option>
              <option value="LEAN_MUSCLE_DEVELOPMENT">
                Lean Muscle Development
              </option>
              <option value="GENERAL_FITNESS">General Fitness</option>
              <option value="ENDURANCE">Endurance</option>
              <option value="ATHLETIC_PERFORMANCE">Athletic Performance</option>
              <option value="MAINTENANCE">Weight Maintenance</option>
            </Select>
            <Select
              label="Food Preference"
              value={form.food_preference}
              onChange={(e) =>
                setForm({ ...form, food_preference: e.target.value })
              }
            >
              <option value="NON_VEGETARIAN">Non-Vegetarian</option>
              <option value="VEGETARIAN">Vegetarian</option>
              <option value="EGGETARIAN">Eggetarian</option>
            </Select>
            <Input
              label="Daily Food Budget (INR)"
              type="number"
              value={form.daily_food_budget_inr}
              onChange={(e) =>
                setForm({ ...form, daily_food_budget_inr: e.target.value })
              }
            />
            <Input
              label="Training Days / Week"
              type="number"
              min="1"
              max="7"
              value={form.training_days_per_week}
              onChange={(e) =>
                setForm({ ...form, training_days_per_week: e.target.value })
              }
            />
            <Input
              label="Session Duration (min)"
              type="number"
              min="15"
              max="180"
              value={form.session_duration_min}
              onChange={(e) =>
                setForm({ ...form, session_duration_min: e.target.value })
              }
            />
            <Input
              label="Contact Phone"
              value={form.contact_phone}
              onChange={(e) =>
                setForm({ ...form, contact_phone: e.target.value })
              }
            />
            <Input
              label="Contact Email"
              type="email"
              value={form.contact_email}
              onChange={(e) =>
                setForm({ ...form, contact_email: e.target.value })
              }
            />
            <Input
              label="Emergency Contact Name"
              value={form.emergency_contact_name}
              onChange={(e) =>
                setForm({ ...form, emergency_contact_name: e.target.value })
              }
            />
            <Input
              label="Emergency Contact Phone"
              value={form.emergency_contact_phone}
              onChange={(e) =>
                setForm({ ...form, emergency_contact_phone: e.target.value })
              }
            />
          </div>

          <Input
            label="Food Allergies / Restrictions"
            value={form.food_allergies}
            onChange={(e) =>
              setForm({ ...form, food_allergies: e.target.value })
            }
            placeholder="e.g. peanuts, lactose"
          />
          <Input
            label="Injuries / Movement Restrictions"
            value={form.injuries_restrictions}
            onChange={(e) =>
              setForm({ ...form, injuries_restrictions: e.target.value })
            }
            placeholder="e.g. mild knee pain, lower back tightness"
          />

          <div className="flex justify-end gap-3 pt-4 border-t border-[#272B32]">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Athlete
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Athlete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Athlete &amp; Account"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#90949E] leading-relaxed">
            Are you sure you want to permanently delete{" "}
            <strong className="text-white">{deleteTarget?.full_name}</strong>?
            This will erase all their database records (diet plans, workouts,
            measurements, medicine logs, AI chats) and delete their Google
            authentication account so any future login starts completely fresh.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={deleting}
              onClick={handleDeleteAthlete}
            >
              <Trash2 className="w-4 h-4" />
              Delete Permanently
            </Button>
          </div>
        </div>
      </Modal>
        </>
      )}
    </div>
  );
}
