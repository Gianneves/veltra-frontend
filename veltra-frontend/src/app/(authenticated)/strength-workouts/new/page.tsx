"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Header } from "@/components/header";
import { PerformanceCard } from "@/components/ui/performance-card";
import { Button } from "@/components/ui/button";
import { StrengthWorkoutExercisesEditor } from "@/components/strength-workout-exercises-editor";
import {
  createStrengthWorkout,
  getStrengthWorkoutByDate,
} from "@/lib/api/strength-workouts";
import { parseDateInput } from "@/lib/format";
import {
  createEmptyExerciseDraft,
  STRENGTH_WORKOUT_INPUT_CLASS,
  toStrengthWorkoutSavePayload,
  validateStrengthWorkoutDraft,
  type StrengthWorkoutExerciseDraft,
  type StrengthWorkoutFormErrors,
} from "@/lib/strength-workout-form";

export default function NewStrengthWorkoutPage() {
  const router = useRouter();
  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [exercises, setExercises] = useState<StrengthWorkoutExerciseDraft[]>([
    createEmptyExerciseDraft(),
  ]);
  const [errors, setErrors] = useState<StrengthWorkoutFormErrors>({
    exerciseErrors: [],
  });
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    const trimmed = date.trim();
    if (!parseDateInput(trimmed)) return;
    let active = true;
    getStrengthWorkoutByDate(trimmed)
      .then((existing) => {
        if (active && existing) {
          router.replace(`/strength-workouts/${existing.id}`);
        }
      })
      .catch(() => {
        // Falha na verificação por data não apaga nem bloqueia o formulário.
      });
    return () => {
      active = false;
    };
  }, [date, router]);

  function updateExercise(
    index: number,
    field: keyof StrengthWorkoutExerciseDraft,
    value: string,
  ) {
    setExercises((prev) =>
      prev.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    );
    setErrors((prev) => ({
      ...prev,
      exerciseErrors: prev.exerciseErrors.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: undefined } : item,
      ),
    }));
  }

  function addExercise() {
    setExercises((prev) => [...prev, createEmptyExerciseDraft()]);
  }

  function removeExercise(index: number) {
    setExercises((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, itemIndex) => itemIndex !== index),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateStrengthWorkoutDraft(
      { date, name, exercises },
      true,
    );
    setErrors(validation.errors);
    if (!validation.valid) {
      setSaveError("");
      return;
    }

    setSubmitting(true);
    setSaveError("");
    const result = await createStrengthWorkout(
      toStrengthWorkoutSavePayload(validation),
    );

    if (result.ok && result.workout) {
      router.replace(`/strength-workouts/${result.workout.id}`);
      return;
    }
    if (result.code === "STRENGTH_WORKOUT_DATE_TAKEN" && result.workoutId) {
      router.replace(`/strength-workouts/${result.workoutId}`);
      return;
    }

    setSaveError(
      result.message ??
        "Não foi possível salvar o treino de força. Tente novamente.",
    );
    setSubmitting(false);
  }

  return (
    <div>
      <Button
        variant="ghost"
        size="sm"
        className="mb-4"
        onClick={() => router.push("/strength-workouts")}
      >
        <ArrowLeft size={16} /> Voltar para treinos de força
      </Button>
      <Header
        title="Novo treino de força"
        subtitle="Escolha a data e monte a lista de exercícios"
      />

      <form onSubmit={handleSubmit} className="max-w-3xl space-y-6" noValidate>
        <PerformanceCard label="Dados do treino">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="strength-date"
                className="mb-1.5 block text-sm font-medium text-on-surface"
              >
                Data
              </label>
              <input
                id="strength-date"
                type="date"
                value={date}
                onChange={(event) => {
                  setDate(event.target.value);
                  setErrors((prev) => ({ ...prev, date: undefined }));
                }}
                className={STRENGTH_WORKOUT_INPUT_CLASS}
              />
              {errors.date && (
                <p className="mt-1 text-xs text-error">{errors.date}</p>
              )}
            </div>
            <div>
              <label
                htmlFor="strength-name"
                className="mb-1.5 block text-sm font-medium text-on-surface"
              >
                Nome do treino
              </label>
              <input
                id="strength-name"
                type="text"
                value={name}
                placeholder="Ex: Upper 1"
                onChange={(event) => {
                  setName(event.target.value);
                  setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                className={STRENGTH_WORKOUT_INPUT_CLASS}
              />
              {errors.name && (
                <p className="mt-1 text-xs text-error">{errors.name}</p>
              )}
            </div>
          </div>
        </PerformanceCard>

        <PerformanceCard label="Exercícios">
          <StrengthWorkoutExercisesEditor
            exercises={exercises}
            errors={errors}
            idPrefix="exercise"
            onChange={updateExercise}
            onAdd={addExercise}
            onRemove={removeExercise}
          />
        </PerformanceCard>

        {saveError && (
          <div
            role="alert"
            className="rounded-lg border border-error/30 bg-error-container px-4 py-3 font-geist text-sm text-on-error-container"
          >
            {saveError}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={submitting}>
            Salvar treino
          </Button>
          <Link
            href="/strength-workouts"
            className="inline-flex items-center justify-center gap-2 rounded-md bg-transparent px-5 py-2.5 font-[700] text-sm tracking-[0.05em] text-on-surface transition-all duration-200 hover:bg-surface-container-high"
          >
            Cancelar
          </Link>
        </div>
      </form>
    </div>
  );
}
