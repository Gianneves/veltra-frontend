"use client";

import { useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ExerciseCatalogPicker } from "@/components/exercise-catalog-picker";
import {
  STRENGTH_WORKOUT_INPUT_CLASS,
  type StrengthWorkoutExerciseDraft,
  type StrengthWorkoutFormErrors,
} from "@/lib/strength-workout-form";

interface StrengthWorkoutExercisesEditorProps {
  exercises: StrengthWorkoutExerciseDraft[];
  errors: StrengthWorkoutFormErrors;
  idPrefix: string;
  onChange: (
    index: number,
    field: keyof StrengthWorkoutExerciseDraft,
    value: string,
  ) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
}

export function StrengthWorkoutExercisesEditor({
  exercises,
  errors,
  idPrefix,
  onChange,
  onAdd,
  onRemove,
}: StrengthWorkoutExercisesEditorProps) {
  const [openPickerIndex, setOpenPickerIndex] = useState<number | null>(null);

  function handleRemove(index: number) {
    setOpenPickerIndex(null);
    onRemove(index);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="font-geist text-sm font-medium text-on-surface">
          Exercícios
        </p>
        <Button type="button" variant="outline" size="sm" onClick={onAdd}>
          <Plus size={14} /> Adicionar exercício
        </Button>
      </div>
      {errors.exercises && (
        <p className="text-xs text-error">{errors.exercises}</p>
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
                    htmlFor={`${idPrefix}-name-${index}`}
                    className="mb-1 block text-xs text-on-surface-variant"
                  >
                    Nome do exercício
                  </label>
                  <input
                    id={`${idPrefix}-name-${index}`}
                    type="text"
                    value={exercise.name}
                    placeholder="Ex: Supino reto"
                    onChange={(event) =>
                      onChange(index, "name", event.target.value)
                    }
                    className={STRENGTH_WORKOUT_INPUT_CLASS}
                  />
                  {exerciseErrors.name && (
                    <p className="mt-1 text-xs text-error">
                      {exerciseErrors.name}
                    </p>
                  )}
                </div>
                <div>
                  <label
                    htmlFor={`${idPrefix}-sets-${index}`}
                    className="mb-1 block text-xs text-on-surface-variant"
                  >
                    Séries
                  </label>
                  <input
                    id={`${idPrefix}-sets-${index}`}
                    type="number"
                    min="1"
                    step="1"
                    value={exercise.sets}
                    onChange={(event) =>
                      onChange(index, "sets", event.target.value)
                    }
                    className={STRENGTH_WORKOUT_INPUT_CLASS}
                  />
                  {exerciseErrors.sets && (
                    <p className="mt-1 text-xs text-error">
                      {exerciseErrors.sets}
                    </p>
                  )}
                </div>
                <div>
                  <label
                    htmlFor={`${idPrefix}-reps-${index}`}
                    className="mb-1 block text-xs text-on-surface-variant"
                  >
                    Repetições
                  </label>
                  <input
                    id={`${idPrefix}-reps-${index}`}
                    type="number"
                    min="1"
                    step="1"
                    value={exercise.reps}
                    onChange={(event) =>
                      onChange(index, "reps", event.target.value)
                    }
                    className={STRENGTH_WORKOUT_INPUT_CLASS}
                  />
                  {exerciseErrors.reps && (
                    <p className="mt-1 text-xs text-error">
                      {exerciseErrors.reps}
                    </p>
                  )}
                </div>
                <div>
                  <label
                    htmlFor={`${idPrefix}-load-${index}`}
                    className="mb-1 block text-xs text-on-surface-variant"
                  >
                    Carga (kg)
                  </label>
                  <input
                    id={`${idPrefix}-load-${index}`}
                    type="number"
                    min="0"
                    step="0.5"
                    value={exercise.loadKg}
                    onChange={(event) =>
                      onChange(index, "loadKg", event.target.value)
                    }
                    className={STRENGTH_WORKOUT_INPUT_CLASS}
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
                    onClick={() => handleRemove(index)}
                    disabled={exercises.length <= 1}
                    aria-label="Remover exercício"
                    title="Remover exercício"
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              </div>
              <div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-expanded={openPickerIndex === index}
                  onClick={() =>
                    setOpenPickerIndex((current) =>
                      current === index ? null : index,
                    )
                  }
                >
                  <Search size={14} /> Buscar no catálogo
                </Button>
                {openPickerIndex === index && (
                  <ExerciseCatalogPicker
                    onSelect={(name) => {
                      onChange(index, "name", name);
                      setOpenPickerIndex(null);
                    }}
                    onUseFreeName={() => setOpenPickerIndex(null)}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
