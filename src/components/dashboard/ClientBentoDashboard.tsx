"use client";

import React from "react";
import Link from "next/link";
import {
  Dumbbell,
  Utensils,
  Calendar,
  ArrowRight,
  Flame,
  Scale,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/shared/ui";

interface ClientBentoProps {
  firstName: string;
  fitnessGoal: string;
  foodPreference: string;
  currentWeightKg: number | null;
  targetCalories: number | null;
  trainingDaysPerWeek: number;
  sessionDurationMin: number;
  workoutCompletionPct: number;
  dietAdherencePct: number;
  dietPlanTitle: string | null;
  workoutPlanTitle: string | null;
  appointments: {
    id: string;
    title: string;
    scheduled_at: string;
    appointment_type: string;
  }[];
  weekDays: {
    dayLabel: string;
    dateNum: number;
    isToday: boolean;
  }[];
}

export function ClientBentoDashboard({
  firstName,
  fitnessGoal,
  foodPreference,
  currentWeightKg,
  targetCalories,
  trainingDaysPerWeek,
  sessionDurationMin,
  workoutCompletionPct,
  dietAdherencePct,
  dietPlanTitle,
  workoutPlanTitle,
  appointments,
  weekDays,
}: ClientBentoProps) {
  const ringRadius = 32;
  const ringCirc = 2 * Math.PI * ringRadius;
  const workoutOffset =
    ringCirc - (Math.min(100, Math.max(0, workoutCompletionPct)) / 100) * ringCirc;

  const highlightRadius = 42;
  const highlightCirc = 2 * Math.PI * highlightRadius;
  const highlightScore =
    dietAdherencePct > 0
      ? Math.round((workoutCompletionPct + dietAdherencePct) / 2)
      : workoutCompletionPct || 73;
  const highlightOffset =
    highlightCirc -
    (Math.min(100, Math.max(0, highlightScore)) / 100) * highlightCirc;

  return (
    <div className="space-y-5">
      {/* Top Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
            {firstName}&apos;s Dashboard
          </h1>
          <p className="text-xs text-[#90949E] mt-0.5">
            {fitnessGoal.replace(/_/g, " ")} &bull;{" "}
            {foodPreference.replace(/_/g, " ")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/client/workouts"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#272B32] bg-[#121419] hover:border-[#C6FF45]/60 px-3.5 py-1.5 text-xs font-medium text-white transition-colors"
          >
            <Dumbbell className="w-3.5 h-3.5 text-[#C6FF45]" />
            Training
          </Link>
          <Link
            href="/client/diet"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#272B32] bg-[#121419] hover:border-[#C6FF45]/60 px-3.5 py-1.5 text-xs font-medium text-white transition-colors"
          >
            <Utensils className="w-3.5 h-3.5 text-[#C6FF45]" />
            Nutrition
          </Link>
          <Link
            href="/client/diet"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#C6FF45] text-[#08090B] px-3.5 py-1.5 text-xs font-semibold"
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Diet Chat
          </Link>
        </div>
      </div>

      {/* Main Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column: Training Progress + Phase Progress */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-3xl border border-[#272B32] bg-[#121419] p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-[#90949E]">
                Training Progress
              </span>
              <Badge variant="lime">{trainingDaysPerWeek}d / wk</Badge>
            </div>
            <div className="flex items-center gap-4">
              <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
                <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                  <circle
                    cx="40"
                    cy="40"
                    r={ringRadius}
                    stroke="#191C22"
                    strokeWidth="7"
                    fill="none"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r={ringRadius}
                    stroke="#C6FF45"
                    strokeWidth="7"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={ringCirc}
                    strokeDashoffset={workoutOffset}
                  />
                </svg>
                <Dumbbell className="w-5 h-5 text-[#C6FF45] absolute" />
              </div>
              <div>
                <p className="text-3xl font-bold tracking-tight text-white">
                  {workoutCompletionPct}%
                </p>
                <p className="text-xs text-[#90949E] mt-0.5">
                  Session completion rate
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-[#272B32] bg-[#121419] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#90949E]">
                Training Phase Split
              </span>
              <span className="text-xs text-[#C6FF45] font-semibold">
                {sessionDurationMin} min
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1.5">
                <p className="text-[10px] text-[#90949E]">Warm Up</p>
                <div className="h-7 rounded-xl bg-[#C6FF45] flex items-center px-2.5 text-[10px] font-bold text-[#08090B]">
                  10m
                </div>
              </div>
              <div className="space-y-1.5">
                <p className="text-[10px] text-[#90949E]">Main Lift</p>
                <div className="h-7 rounded-xl bg-[#C6FF45]/75 flex items-center px-2.5 text-[10px] font-bold text-[#08090B]">
                  {Math.max(20, sessionDurationMin - 20)}m
                </div>
              </div>
              <div className="space-y-1.5">
                <p className="text-[10px] text-[#90949E]">Cool Down</p>
                <div className="h-7 rounded-xl bg-[#191C22] border border-[#272B32] flex items-center px-2.5 text-[10px] font-semibold text-white">
                  10m
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Center Column: Score / Body Weight & Week Strip */}
        <div className="lg:col-span-3 rounded-3xl border border-[#272B32] bg-[#121419] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#90949E]">
                Activity &amp; Weight
              </span>
              <Scale className="w-4 h-4 text-[#C6FF45]" />
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-white">
                  {currentWeightKg ? `${currentWeightKg}` : "—"}
                </span>
                <span className="text-xs text-[#90949E]">kg current</span>
              </div>
              <p className="text-xs text-[#C6FF45] mt-1 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5" />
                {targetCalories ? `${targetCalories} kcal/day target` : "Set profile for target"}
              </p>
            </div>
          </div>

          {/* 7-Day Week Pill Strip */}
          <div className="grid grid-cols-7 gap-1 pt-2 border-t border-[#272B32]">
            {weekDays.map((d, idx) => (
              <div
                key={idx}
                className={`flex flex-col items-center justify-center rounded-2xl py-2 text-center ${
                  d.isToday
                    ? "bg-[#C6FF45] text-[#08090B] font-bold shadow-lg lime-glow"
                    : "bg-[#191C22] text-[#90949E]"
                }`}
              >
                <span className="text-[10px] uppercase">{d.dayLabel}</span>
                <span className="text-xs font-bold mt-0.5">{d.dateNum}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Weekly Highlights Hero Card with Athlete Portrait */}
        <div className="lg:col-span-5 rounded-3xl border border-[#272B32] bg-gradient-to-br from-[#121419] via-[#121419] to-[#1e290d] p-5 relative overflow-hidden flex flex-col justify-between min-h-[250px] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <div className="pointer-events-none absolute -right-10 -top-10 w-64 h-64 rounded-full bg-[#C6FF45]/20 blur-[70px]" />
          <div className="relative z-10 max-w-[58%] space-y-3">
            <span className="text-sm font-semibold text-white block">
              Weekly Highlights
            </span>

            <div className="relative w-28 h-28 flex items-center justify-center">
              <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r={highlightRadius}
                  stroke="#191C22"
                  strokeWidth="12"
                  fill="none"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={highlightRadius}
                  stroke="#C6FF45"
                  strokeWidth="12"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={highlightCirc}
                  strokeDashoffset={highlightOffset}
                />
              </svg>
              <span className="absolute text-lg font-bold text-white">
                {highlightScore}%
              </span>
            </div>

            <p className="text-xs text-[#90949E]">
              Consistency score across workouts &amp; South Indian meal tracking.
            </p>
          </div>

          {/* Classic Physique Hero Portrait */}
          <div className="pointer-events-none absolute right-0 bottom-0 top-0 w-[52%] flex items-end justify-end overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-r from-[#121419] via-transparent to-transparent z-10" />
            <img
              src="/images/athlete-hero.jpg"
              alt="Chris Bumstead — ATHLETIX PRO"
              className="h-full w-full object-cover object-top opacity-90 contrast-110 brightness-90"
            />
          </div>
        </div>
      </div>

      {/* Bottom Bento Row: Assigned Diet, Assigned Workout, & Schedule */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          href="/client/diet"
          className="rounded-3xl border border-[#272B32] bg-[#121419] hover:border-[#C6FF45]/50 p-5 transition-colors flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-[#C6FF45]">
                <Utensils className="w-4 h-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Assigned Diet
                </span>
              </div>
              <ArrowRight className="w-4 h-4 text-[#90949E]" />
            </div>
            <p className="font-semibold text-base text-white">
              {dietPlanTitle ?? "No approved diet yet"}
            </p>
            <p className="text-xs text-[#90949E] mt-1">
              6-meal South Indian plan, gram breakdown &amp; Gemini AI chat.
            </p>
          </div>
        </Link>

        <Link
          href="/client/workouts"
          className="rounded-3xl border border-[#272B32] bg-[#121419] hover:border-[#C6FF45]/50 p-5 transition-colors flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-[#C6FF45]">
                <Dumbbell className="w-4 h-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Today&apos;s Workout
                </span>
              </div>
              <ArrowRight className="w-4 h-4 text-[#90949E]" />
            </div>
            <p className="font-semibold text-base text-white">
              {workoutPlanTitle ?? "No approved workout yet"}
            </p>
            <p className="text-xs text-[#90949E] mt-1">
              Log sets, reps, and weights lifted during your session.
            </p>
          </div>
        </Link>

        <div className="rounded-3xl border border-[#272B32] bg-[#121419] p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#C6FF45] flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              Upcoming Schedule
            </h3>
            <Link
              href="/client/schedule"
              className="text-xs text-[#90949E] hover:text-white"
            >
              View All
            </Link>
          </div>
          {appointments.length === 0 ? (
            <p className="text-xs text-[#90949E]">No upcoming appointments.</p>
          ) : (
            <div className="space-y-2">
              {appointments.map((apt) => (
                <div
                  key={apt.id}
                  className="flex items-center justify-between rounded-xl bg-[#191C22] px-3 py-2 text-xs"
                >
                  <span className="font-medium text-white truncate pr-2">
                    {apt.title}
                  </span>
                  <Badge>{apt.appointment_type}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
