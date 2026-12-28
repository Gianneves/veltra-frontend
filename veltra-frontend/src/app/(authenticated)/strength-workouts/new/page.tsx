"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { Header } from "@/components/header";
import { PerformanceCard } from "@/components/ui/performance-card";
import { Button } from "@/components/ui/button";
import {
  createStrengthWorkout,
  getStrengthWorkoutByDate,
} from "@/lib/api/strength-workouts";
import { parseDateInput } from "@/lib/format";
import {
  createEmptyExerciseDraft,
  toStrengthWorkoutSavePayload,
  validateStrengthWorkoutDraft,
  type StrengthWorkoutExerciseDraft,
  type StrengthWorkoutFormErrors,
} from "@/lib/strength-workout-form";

const INPUT_CLASS =
  "w-full rounded-xl bg-surface-container-highest border-0 px-4 py-3 font-geist text-sm text-on-surface placeholder:text-on-surface-variant outline-none focus:ring-2 focus:ring-primary";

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
                className={INPUT_CLASS}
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
                className={INPUT_CLASS}
              />
              {errors.name && (
                <p className="mt-1 text-xs text-error">{errors.name}</p>
              )}
            </div>
          </div>
        </PerformanceCard>

        <PerformanceCard
          label="Exercícios"
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addExercise}
            >
              <Plus size={14} /> Adicionar exercício
            </Button>
          }
        >
          {errors.exercises && (
            <p className="mb-3 text-xs text-error">{errors.exercises}</p>
          )}
          <div className="space-y-4">
            {exercises.map((exercise, index) => {
              const exerciseErrors = errors.exerciseErrors[index] ?? {};
              return (
                <div
                  key={index}
                  className="rounded-lg border border-surface-container-highest bg-surface-container-low p-4"
                >
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-6">
                    <div className="md:col-span-2">
                      <label
                        htmlFor={`exercise-name-${index}`}
                        className="mb-1 block text-xs text-on-surface-variant"
                      >
                        Nome do exercício
                      </label>
                      <input
                        id={`exercise-name-${index}`}
                        type="text"
                        value={exercise.name}
                        placeholder="Ex: Supino reto"
                        onChange={(event) =>
                          updateExercise(index, "name", event.target.value)
                        }
                        className={INPUT_CLASS}
                      />
                      {exerciseErrors.name && (
                        <p className="mt-1 text-xs text-error">
                          {exerciseErrors.name}
                        </p>
                      )}
                    </div>
                    <div>
                      <label
                        htmlFor={`exercise-sets-${index}`}
                        className="mb-1 block text-xs text-on-surface-variant"
                      >
                        Séries
                      </label>
                      <input
                        id={`exercise-sets-${index}`}
                        type="number"
                        min="1"
                        step="1"
                        value={exercise.sets}
                        onChange={(event) =>
                          updateExercise(index, "sets", event.target.value)
                        }
                        className={INPUT_CLASS}
                      />
                      {exerciseErrors.sets && (
                        <p className="mt-1 text-xs text-error">
                          {exerciseErrors.sets}
                        </p>
                      )}
                    </div>
                    <div>
                      <label
                        htmlFor={`exercise-reps-${index}`}
                        className="mb-1 block text-xs text-on-surface-variant"
                      >
                        Repetições
                      </label>
                      <input
                        id={`exercise-reps-${index}`}
                        type="number"
                        min="1"
                        step="1"
                        value={exercise.reps}
                        onChange={(event) =>
                          updateExercise(index, "reps", event.target.value)
                        }
                        className={INPUT_CLASS}
                      />
                      {exerciseErrors.reps && (
                        <p className="mt-1 text-xs text-error">
                          {exerciseErrors.reps}
                        </p>
                      )}
                    </div>
                    <div>
                      <label
                        htmlFor={`exercise-load-${index}`}
                        className="mb-1 block text-xs text-on-surface-variant"
                      >
                        Carga (kg)
                      </label>
                      <input
                        id={`exercise-load-${index}`}
                        type="number"
                        min="0"
                        step="0.5"
                        value={exercise.loadKg}
                        onChange={(event) =>
                          updateExercise(index, "loadKg", event.target.value)
                        }
                        className={INPUT_CLASS}
                      />
                      {exerciseErrors.loadKg && (
                        <p className="mt-1 text-xs text-error">
                          {exerciseErrors.loadKg}
                        </p>
                      )}
                    </div>
                    <div className="flex items-end justify-end md:justify-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeExercise(index)}
                        disabled={exercises.length <= 1}
                        aria-label="Remover exercício"
                        title="Remover exercício"
                      >
                        <Trash2 size={16} />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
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
