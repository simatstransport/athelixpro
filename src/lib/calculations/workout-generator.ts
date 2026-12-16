import type {
  Exercise,
  FitnessGoal,
  MuscleGroup,
  TrainingExperience,
} from "../../types/database";

export interface WorkoutExerciseDraft {
  exerciseId: string;
  exerciseName: string;
  muscleGroup: MuscleGroup;
  equipment: string;
  sets: number;
  repRange: string;
  restSeconds: number;
  sortOrder: number;
  coachingInstructions: string;
}

export interface WorkoutDayDraft {
  dayOfWeek: number; // 1 = Monday .. 7 = Sunday
  dayName: string;
  trainingTitle: string;
  targetMuscleGroups: MuscleGroup[];
  isRestDay: boolean;
  warmupNotes: string;
  cooldownNotes: string;
  exercises: WorkoutExerciseDraft[];
}

export interface GeneratedWorkoutPlanDraft {
  trainingSplit: string;
  days: WorkoutDayDraft[];
  requiresInjuryReview: boolean;
  disclaimer: string;
}

const DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

function getGoalPrescription(
  goal: FitnessGoal,
  experience: TrainingExperience
): { sets: number; repRange: string; restSec: number } {
  const expBonus = experience === "ADVANCED" ? 1 : 0;
  switch (goal) {
    case "STRENGTH_DEVELOPMENT":
      return { sets: 4 + expBonus, repRange: "4-6", restSec: 150 };
    case "MUSCLE_HYPERTROPHY":
    case "LEAN_MUSCLE_DEVELOPMENT":
      return { sets: 3 + expBonus, repRange: "8-12", restSec: 90 };
    case "FAT_LOSS":
      return { sets: 3, repRange: "12-15", restSec: 60 };
    case "ENDURANCE":
      return { sets: 3, repRange: "15-20", restSec: 45 };
    default:
      return { sets: 3, repRange: "10-12", restSec: 75 };
  }
}

export function filterExercisesSafely(
  exercises: Exercise[],
  availableEquipment: string[],
  injuriesRestrictions: string
): Exercise[] {
  const eqSet = new Set(availableEquipment.map((e) => e.toUpperCase()));
  const injuryTokens = injuriesRestrictions
    .toLowerCase()
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return exercises.filter((ex) => {
    if (eqSet.size > 0 && !eqSet.has(ex.equipment.toUpperCase())) {
      return false;
    }
    if (injuryTokens.length > 0) {
      const text = `${ex.name} ${ex.muscle_group} ${ex.instructions}`.toLowerCase();
      // Exclude exercises that explicitly conflict with recorded injury keywords
      if (
        injuryTokens.some(
          (tok) =>
            (tok.includes("knee") && (text.includes("squat") || text.includes("lunge"))) ||
            (tok.includes("shoulder") && text.includes("overhead")) ||
            (tok.includes("back") && text.includes("bent-over")) ||
            text.includes(tok)
        )
      ) {
        return false;
      }
    }
    return true;
  });
}

export function generateWorkoutDraft(params: {
  exercises: Exercise[];
  fitnessGoal: FitnessGoal;
  trainingExperience: TrainingExperience;
  trainingDaysPerWeek: number;
  sessionDurationMin: number;
  availableEquipment: string[];
  injuriesRestrictions: string;
}): GeneratedWorkoutPlanDraft {
  const safeExercises = filterExercisesSafely(
    params.exercises,
    params.availableEquipment,
    params.injuriesRestrictions
  );
  const rx = getGoalPrescription(params.fitnessGoal, params.trainingExperience);
  const maxExercisesPerSession = Math.max(
    3,
    Math.min(7, Math.floor(params.sessionDurationMin / 12))
  );

  const templates: { title: string; groups: MuscleGroup[] }[] =
    params.trainingDaysPerWeek <= 3
      ? [
          { title: "Full Body A (Compound Focus)", groups: ["CHEST", "BACK", "LEGS", "CORE"] },
          { title: "Full Body B (Hypertrophy & Core)", groups: ["SHOULDERS", "BICEPS", "TRICEPS", "LEGS"] },
          { title: "Full Body C (Conditioning & Pull)", groups: ["BACK", "CHEST", "CORE", "CARDIO"] },
        ]
      : params.trainingDaysPerWeek === 4
        ? [
            { title: "Upper Body Push & Arms", groups: ["CHEST", "SHOULDERS", "TRICEPS"] },
            { title: "Lower Body & Core", groups: ["LEGS", "CORE"] },
            { title: "Upper Body Pull & Rear Delts", groups: ["BACK", "BICEPS", "SHOULDERS"] },
            { title: "Lower Body & Conditioning", groups: ["LEGS", "CARDIO", "CORE"] },
          ]
        : [
            { title: "Push (Chest, Shoulders, Triceps)", groups: ["CHEST", "SHOULDERS", "TRICEPS"] },
            { title: "Pull (Back, Biceps, Rear Delts)", groups: ["BACK", "BICEPS"] },
            { title: "Legs & Core Power", groups: ["LEGS", "CORE"] },
            { title: "Upper Hypertrophy & Conditioning", groups: ["CHEST", "BACK", "CARDIO"] },
            { title: "Lower & Arms Accessory", groups: ["LEGS", "BICEPS", "TRICEPS"] },
            { title: "Active Conditioning & Core", groups: ["CARDIO", "CORE", "SHOULDERS"] },
          ];

  const days: WorkoutDayDraft[] = [];
  let templateIdx = 0;

  for (let i = 0; i < 7; i++) {
    const isTrainingDay = templateIdx < params.trainingDaysPerWeek && i < 6;
    if (!isTrainingDay) {
      days.push({
        dayOfWeek: i + 1,
        dayName: DAY_NAMES[i],
        trainingTitle: "Rest & Active Recovery",
        targetMuscleGroups: [],
        isRestDay: true,
        warmupNotes: "Light mobility & 15 min brisk walk optional",
        cooldownNotes: "Foam rolling & sleep optimization",
        exercises: [],
      });
      continue;
    }

    const tpl = templates[templateIdx % templates.length];
    templateIdx++;

    const picked: Exercise[] = [];
    for (const grp of tpl.groups) {
      const grpMatches = safeExercises.filter((e) => e.muscle_group === grp);
      for (const m of grpMatches) {
        if (picked.length < maxExercisesPerSession && !picked.some((p) => p.id === m.id)) {
          picked.push(m);
        }
        if (picked.filter((p) => p.muscle_group === grp).length >= 2) break;
      }
    }

    if (params.fitnessGoal === "FAT_LOSS" && !picked.some((p) => p.muscle_group === "CARDIO")) {
      const cardio = safeExercises.find((e) => e.muscle_group === "CARDIO");
      if (cardio) picked.push(cardio);
    }

    days.push({
      dayOfWeek: i + 1,
      dayName: DAY_NAMES[i],
      trainingTitle: tpl.title,
      targetMuscleGroups: tpl.groups,
      isRestDay: false,
      warmupNotes: "5-8 min dynamic joint mobility + 2 ramp-up sets",
      cooldownNotes: "5 min static stretching + hydration",
      exercises: picked.map((ex, idx) => ({
        exerciseId: ex.id,
        exerciseName: ex.name,
        muscleGroup: ex.muscle_group,
        equipment: ex.equipment,
        sets: ex.muscle_group === "CARDIO" ? 1 : rx.sets,
        repRange: ex.muscle_group === "CARDIO" ? ex.default_reps : rx.repRange,
        restSeconds: ex.muscle_group === "CARDIO" ? 0 : rx.restSec,
        sortOrder: idx + 1,
        coachingInstructions: ex.instructions,
      })),
    });
  }

  return {
    trainingSplit:
      params.trainingDaysPerWeek <= 3
        ? "Full Body Split"
        : params.trainingDaysPerWeek === 4
          ? "Upper / Lower Split"
          : "Push / Pull / Legs Hybrid",
    days,
    requiresInjuryReview: params.injuriesRestrictions.trim().length > 0,
    disclaimer:
      "Draft generated for coach review. Verify exercise selection against athlete mobility and never auto-publish.",
  };
}
