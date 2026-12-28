import { parseDateInput } from "./format";
import type {
  StrengthWorkoutExercisePayload,
  StrengthWorkoutSavePayload,
  StrengthWorkoutUpdatePayload,
} from "./api/types";

export interface StrengthWorkoutExerciseDraft {
  name: string;
  sets: string;
  reps: string;
  loadKg: string;
}

export interface StrengthWorkoutDraft {
  date: string;
  name: string;
  exercises: StrengthWorkoutExerciseDraft[];
}

export interface StrengthWorkoutExerciseErrors {
  name?: string;
  sets?: string;
  reps?: string;
  loadKg?: string;
}

export interface StrengthWorkoutFormErrors {
  date?: string;
  name?: string;
  exercises?: string;
  exerciseErrors: StrengthWorkoutExerciseErrors[];
}

export interface StrengthWorkoutFormValidation {
  valid: boolean;
  errors: StrengthWorkoutFormErrors;
  name: string;
  date: string;
  exercises: StrengthWorkoutExercisePayload[];
}

export function createEmptyExerciseDraft(): StrengthWorkoutExerciseDraft {
  return { name: "", sets: "", reps: "", loadKg: "" };
}

export function formatStrengthWorkoutDate(value: string): string {
  const date = parseDateInput(value);
  if (!date) return value || "-";
  const formatted = date.toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function parseInteger(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) ? parsed : null;
}

function parseNumber(value: string): number | null {
  const trimmed = value.trim().replace(",", ".");
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function validateStrengthWorkoutDraft(
  draft: StrengthWorkoutDraft,
  requireDate = true,
): StrengthWorkoutFormValidation {
  const errors: StrengthWorkoutFormErrors = { exerciseErrors: [] };

  if (requireDate && !parseDateInput(draft.date.trim())) {
    errors.date = "Informe uma data válida no formato AAAA-MM-DD.";
  }

  const name = draft.name.trim();
  if (!name) {
    errors.name = "Informe o nome do treino de força.";
  }

  if (draft.exercises.length === 0) {
    errors.exercises = "Adicione pelo menos um exercício.";
  }

  const exercises: StrengthWorkoutExercisePayload[] = [];

  draft.exercises.forEach((exercise) => {
    const exerciseErrors: StrengthWorkoutExerciseErrors = {};
    const exerciseName = exercise.name.trim();
    if (!exerciseName) {
      exerciseErrors.name = "Informe o nome do exercício.";
    }

    const sets = parseInteger(exercise.sets);
    if (sets === null || sets < 1) {
      exerciseErrors.sets = "Séries devem ser um número inteiro maior ou igual a 1.";
    }

    const reps = parseInteger(exercise.reps);
    if (reps === null || reps < 1) {
      exerciseErrors.reps =
        "Repetições devem ser um número inteiro maior ou igual a 1.";
    }

    const loadKg = parseNumber(exercise.loadKg);
    if (loadKg === null || loadKg < 0) {
      exerciseErrors.loadKg = "Informe uma carga em kg igual ou maior que 0.";
    }

    errors.exerciseErrors.push(exerciseErrors);

    if (
      exerciseName &&
      sets !== null &&
      sets >= 1 &&
      reps !== null &&
      reps >= 1 &&
      loadKg !== null &&
      loadKg >= 0
    ) {
      exercises.push({ name: exerciseName, sets, reps, loadKg });
    }
  });

  const hasErrors =
    Boolean(errors.date || errors.name || errors.exercises) ||
    errors.exerciseErrors.some(
      (item) => Boolean(item.name || item.sets || item.reps || item.loadKg),
    );

  return {
    valid: !hasErrors,
    errors,
    name,
    date: draft.date.trim(),
    exercises: hasErrors ? [] : exercises,
  };
}

export function toStrengthWorkoutSavePayload(
  validation: StrengthWorkoutFormValidation,
): StrengthWorkoutSavePayload {
  return {
    date: validation.date,
    name: validation.name,
    exercises: validation.exercises,
  };
}

export function toStrengthWorkoutUpdatePayload(
  validation: StrengthWorkoutFormValidation,
): StrengthWorkoutUpdatePayload {
  return {
    name: validation.name,
    exercises: validation.exercises,
  };
}
