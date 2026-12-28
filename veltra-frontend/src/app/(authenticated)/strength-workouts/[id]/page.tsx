"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Copy,
  Dumbbell,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { Header } from "@/components/header";
import { PerformanceCard } from "@/components/ui/performance-card";
import { StatItem } from "@/components/ui/stat-item";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  completeStrengthWorkout,
  copyStrengthWorkout,
  deleteStrengthWorkout,
  getStrengthWorkout,
  uncompleteStrengthWorkout,
  updateStrengthWorkout,
} from "@/lib/api/strength-workouts";
import type { StrengthWorkoutDetail } from "@/lib/api/types";
import { formatNumber, parseDateInput } from "@/lib/format";
import {
  createEmptyExerciseDraft,
  formatStrengthWorkoutDate,
  toStrengthWorkoutUpdatePayload,
  validateStrengthWorkoutDraft,
  type StrengthWorkoutExerciseDraft,
  type StrengthWorkoutFormErrors,
} from "@/lib/strength-workout-form";

const INPUT_CLASS =
  "w-full rounded-xl bg-surface-container-highest border-0 px-4 py-3 font-geist text-sm text-on-surface placeholder:text-on-surface-variant outline-none focus:ring-2 focus:ring-primary";

const DELETE_CONFIRMATION_TEXT =
  "Excluir este treino de força? Ele sai do dia do Plano, da Aderência semanal e do histórico dos exercícios.";

export default function StrengthWorkoutDetailPage() {
  const params = useParams();
  const router = useRouter();
  const workoutId = typeof params.id === "string" ? params.id : "";

  const [workout, setWorkout] = useState<StrengthWorkoutDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editExercises, setEditExercises] = useState<
    StrengthWorkoutExerciseDraft[]
  >([]);
  const [editErrors, setEditErrors] = useState<StrengthWorkoutFormErrors>({
    exerciseErrors: [],
  });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const [completing, setCompleting] = useState(false);
  const [actionError, setActionError] = useState("");

  const [copyOpen, setCopyOpen] = useState(false);
  const [copyDate, setCopyDate] = useState("");
  const [copyError, setCopyError] = useState("");
  const [copying, setCopying] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!workoutId) {
      setLoading(false);
      setLoadError(true);
      return;
    }
    let active = true;
    setLoading(true);
    setLoadError(false);
    getStrengthWorkout(workoutId)
      .then((data) => {
        if (active) setWorkout(data);
      })
      .catch(() => {
        if (active) {
          setWorkout(null);
          setLoadError(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [workoutId, reloadKey]);

  function startEditing() {
    if (!workout) return;
    const mapped = workout.exercises.map((exercise) => ({
      name: exercise.name,
      sets: String(exercise.sets),
      reps: String(exercise.reps),
      loadKg: String(exercise.loadKg),
    }));
    setEditName(workout.name);
    setEditExercises(
      mapped.length > 0 ? mapped : [createEmptyExerciseDraft()],
    );
    setEditErrors({ exerciseErrors: [] });
    setSaveError("");
    setEditing(true);
  }

  function updateEditExercise(
    index: number,
    field: keyof StrengthWorkoutExerciseDraft,
    value: string,
  ) {
    setEditExercises((prev) =>
      prev.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    );
    setEditErrors((prev) => ({
      ...prev,
      exerciseErrors: prev.exerciseErrors.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: undefined } : item,
      ),
    }));
  }

  function addEditExercise() {
    setEditExercises((prev) => [...prev, createEmptyExerciseDraft()]);
  }

  function removeEditExercise(index: number) {
    setEditExercises((prev) =>
      prev.length <= 1
        ? prev
        : prev.filter((_, itemIndex) => itemIndex !== index),
    );
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workout) return;
    const validation = validateStrengthWorkoutDraft(
      { date: workout.date, name: editName, exercises: editExercises },
      false,
    );
    setEditErrors(validation.errors);
    if (!validation.valid) {
      setSaveError("");
      return;
    }

    setSaving(true);
    setSaveError("");
    const result = await updateStrengthWorkout(
      workout.id,
      toStrengthWorkoutUpdatePayload(validation),
    );
    if (result.ok && result.workout) {
      setWorkout(result.workout);
      setEditing(false);
      setEditErrors({ exerciseErrors: [] });
    } else {
      setSaveError(
        result.message ??
          "Não foi possível salvar as alterações do treino de força. Tente novamente.",
      );
    }
    setSaving(false);
  }

  async function handleToggleComplete() {
    if (!workout) return;
    setCompleting(true);
    setActionError("");
    const result = workout.completed
      ? await uncompleteStrengthWorkout(workout.id)
      : await completeStrengthWorkout(workout.id);
    if (result.ok && result.workout) {
      setWorkout(result.workout);
    } else {
      setActionError(
        result.message ??
          "Não foi possível atualizar a situação do treino de força. Tente novamente.",
      );
    }
    setCompleting(false);
  }

  function openCopyDialog() {
    setCopyDate("");
    setCopyError("");
    setCopyOpen(true);
  }

  async function handleCopy() {
    if (!workout) return;
    const date = copyDate.trim();
    if (!parseDateInput(date)) {
      setCopyError("Informe uma data válida no formato AAAA-MM-DD.");
      return;
    }
    setCopying(true);
    setCopyError("");
    const result = await copyStrengthWorkout(workout.id, date);
    if (result.ok && result.workout) {
      setCopyOpen(false);
      router.push(`/strength-workouts/${result.workout.id}`);
      return;
    }
    if (result.code === "STRENGTH_WORKOUT_DATE_TAKEN" && result.workoutId) {
      setCopyOpen(false);
      router.push(`/strength-workouts/${result.workoutId}`);
      return;
    }
    setCopyError(
      result.message ??
        "Não foi possível copiar o treino de força. Tente novamente.",
    );
    setCopying(false);
  }

  async function handleDelete() {
    if (!workout) return;
    setDeleting(true);
    setDeleteError("");
    const result = await deleteStrengthWorkout(workout.id);
    if (result.ok) {
      setDeleteOpen(false);
      router.replace("/strength-workouts");
      return;
    }
    setDeleteError(
      result.message ??
        "Não foi possível excluir o treino de força. Tente novamente.",
    );
    setDeleting(false);
  }

  if (loading) {
    return (
      <div>
        <Header title="Treino de força" subtitle="Carregando..." />
        <div className="flex items-center justify-center py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      </div>
    );
  }

  if (loadError || !workout) {
    return (
      <div>
        <Header title="Treino de força" />
        <div className="max-w-xl rounded-lg border border-error/30 bg-error-container px-5 py-4">
          <p role="alert" className="font-geist text-sm text-on-error-container">
            Não foi possível carregar o treino de força. Verifique sua conexão
            e tente novamente.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button
              variant="outline"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              <RefreshCw size={16} /> Tentar novamente
            </Button>
            <Button
              variant="ghost"
              onClick={() => router.push("/strength-workouts")}
            >
              <ArrowLeft size={16} /> Voltar para treinos de força
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl">
      <Button
        variant="ghost"
        size="sm"
        className="mb-4"
        onClick={() => router.push("/strength-workouts")}
      >
        <ArrowLeft size={16} /> Voltar para treinos de força
      </Button>

      <Header
        title={workout.name}
        subtitle={formatStrengthWorkoutDate(workout.date)}
      />

      <div className="space-y-6">
        <PerformanceCard
          label="Resumo"
          icon={<Dumbbell size={14} className="text-primary" />}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-6">
              <StatItem
                label="Situação"
                value={workout.completed ? "Feito" : "Planejado"}
                icon={
                  workout.completed ? (
                    <CheckCircle2 size={14} className="text-primary" />
                  ) : (
                    <Circle
                      size={14}
                      className="text-on-surface-variant"
                    />
                  )
                }
              />
              <StatItem
                label="Exercícios"
                value={String(workout.exercises.length)}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant={workout.completed ? "outline" : "primary"}
                onClick={handleToggleComplete}
                loading={completing}
              >
                {workout.completed
                  ? "Desfazer conclusão"
                  : "Marcar como feito"}
              </Button>
              <Button
                variant="outline"
                onClick={startEditing}
                disabled={editing}
              >
                <Pencil size={14} /> Editar
              </Button>
              <Button variant="outline" onClick={openCopyDialog}>
                <Copy size={14} /> Copiar para outra data
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  setDeleteError("");
                  setDeleteOpen(true);
                }}
              >
                <Trash2 size={14} /> Excluir treino de força
              </Button>
            </div>
          </div>
          {actionError && (
            <p role="alert" className="mt-3 font-geist text-sm text-error">
              {actionError}
            </p>
          )}
        </PerformanceCard>

        {editing ? (
          <PerformanceCard label="Editar treino de força">
            <form onSubmit={handleSave} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="edit-workout-name"
                  className="mb-1.5 block text-sm font-medium text-on-surface"
                >
                  Nome do treino
                </label>
                <input
                  id="edit-workout-name"
                  type="text"
                  value={editName}
                  onChange={(event) => {
                    setEditName(event.target.value);
                    setEditErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  className={INPUT_CLASS}
                />
                {editErrors.name && (
                  <p className="mt-1 text-xs text-error">{editErrors.name}</p>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-geist text-sm font-medium text-on-surface">
                    Exercícios
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addEditExercise}
                  >
                    <Plus size={14} /> Adicionar exercício
                  </Button>
                </div>
                {editErrors.exercises && (
                  <p className="text-xs text-error">{editErrors.exercises}</p>
                )}
                {editExercises.map((exercise, index) => {
                  const exerciseErrors =
                    editErrors.exerciseErrors[index] ?? {};
                  return (
                    <div
                      key={index}
                      className="rounded-lg border border-surface-container-highest bg-surface-container-low p-4"
                    >
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-6">
                        <div className="md:col-span-2">
                          <label
                            htmlFor={`edit-exercise-name-${index}`}
                            className="mb-1 block text-xs text-on-surface-variant"
                          >
                            Nome do exercício
                          </label>
                          <input
                            id={`edit-exercise-name-${index}`}
                            type="text"
                            value={exercise.name}
                            onChange={(event) =>
                              updateEditExercise(
                                index,
                                "name",
                                event.target.value,
                              )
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
                            htmlFor={`edit-exercise-sets-${index}`}
                            className="mb-1 block text-xs text-on-surface-variant"
                          >
                            Séries
                          </label>
                          <input
                            id={`edit-exercise-sets-${index}`}
                            type="number"
                            min="1"
                            step="1"
                            value={exercise.sets}
                            onChange={(event) =>
                              updateEditExercise(
                                index,
                                "sets",
                                event.target.value,
                              )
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
                            htmlFor={`edit-exercise-reps-${index}`}
                            className="mb-1 block text-xs text-on-surface-variant"
                          >
                            Repetições
                          </label>
                          <input
                            id={`edit-exercise-reps-${index}`}
                            type="number"
                            min="1"
                            step="1"
                            value={exercise.reps}
                            onChange={(event) =>
                              updateEditExercise(
                                index,
                                "reps",
                                event.target.value,
                              )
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
                            htmlFor={`edit-exercise-load-${index}`}
                            className="mb-1 block text-xs text-on-surface-variant"
                          >
                            Carga (kg)
                          </label>
                          <input
                            id={`edit-exercise-load-${index}`}
                            type="number"
                            min="0"
                            step="0.5"
                            value={exercise.loadKg}
                            onChange={(event) =>
                              updateEditExercise(
                                index,
                                "loadKg",
                                event.target.value,
                              )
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
                            onClick={() => removeEditExercise(index)}
                            disabled={editExercises.length <= 1}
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

              {saveError && (
                <div
                  role="alert"
                  className="rounded-lg border border-error/30 bg-error-container px-4 py-3 font-geist text-sm text-on-error-container"
                >
                  {saveError}
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <Button type="submit" loading={saving}>
                  Salvar alterações
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={saving}
                  onClick={() => {
                    setEditing(false);
                    setEditErrors({ exerciseErrors: [] });
                    setSaveError("");
                  }}
                >
                  Cancelar
                </Button>
              </div>
            </form>
          </PerformanceCard>
        ) : (
          <PerformanceCard label="Exercícios">
            <div className="space-y-4">
              {workout.exercises.map((exercise) => {
                const history = exercise.history ?? [];
                return (
                  <div
                    key={exercise.id}
                    className="rounded-lg border border-surface-container-highest bg-surface-container-low p-4"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-geist text-base font-semibold text-on-surface">
                        {exercise.name}
                      </h3>
                      <p className="font-geist text-sm text-on-surface-variant">
                        {exercise.sets}{" "}
                        {exercise.sets === 1 ? "série" : "séries"} ·{" "}
                        {exercise.reps}{" "}
                        {exercise.reps === 1 ? "repetição" : "repetições"} ·{" "}
                        {formatNumber(exercise.loadKg, 1)} kg
                      </p>
                    </div>
                    <div className="mt-3">
                      <p className="font-geist text-[11px] font-semibold uppercase tracking-[0.05em] text-on-surface-variant">
                        Últimos registros
                      </p>
                      {history.length === 0 ? (
                        <p className="mt-1 font-geist text-sm text-on-surface-variant">
                          Nenhum registro anterior para este exercício.
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-1.5">
                          {history.map((entry, entryIndex) => (
                            <li
                              key={`${entry.date}-${entryIndex}`}
                              className="flex flex-wrap items-center justify-between gap-2 font-geist text-sm text-on-surface"
                            >
                              <span>
                                {formatStrengthWorkoutDate(entry.date)}
                              </span>
                              <span className="text-on-surface-variant">
                                {entry.sets}x{entry.reps} ·{" "}
                                {formatNumber(entry.loadKg, 1)} kg
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </PerformanceCard>
        )}
      </div>

      <AlertDialog
        open={copyOpen}
        onOpenChange={(open) => {
          if (copying) return;
          setCopyOpen(open);
          if (!open) {
            setCopyDate("");
            setCopyError("");
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Copiar para outra data</AlertDialogTitle>
            <AlertDialogDescription>
              Escolha a data de destino. O treino copiado começa como planejado
              e é independente deste.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div>
            <label
              htmlFor="copy-workout-date"
              className="mb-1.5 block text-sm font-medium text-on-surface"
            >
              Data de destino
            </label>
            <input
              id="copy-workout-date"
              type="date"
              value={copyDate}
              onChange={(event) => {
                setCopyDate(event.target.value);
                setCopyError("");
              }}
              className={INPUT_CLASS}
            />
            {copyError && (
              <p role="alert" className="mt-2 text-sm text-error">
                {copyError}
              </p>
            )}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={copying}>Cancelar</AlertDialogCancel>
            <Button type="button" onClick={handleCopy} loading={copying}>
              Copiar treino
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (deleting) return;
          setDeleteOpen(open);
          if (!open) setDeleteError("");
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir treino de força</AlertDialogTitle>
            <AlertDialogDescription>
              {DELETE_CONFIRMATION_TEXT}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && (
            <p role="alert" className="text-sm text-error">
              {deleteError}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void handleDelete();
              }}
              disabled={deleting}
            >
              {deleting ? "Excluindo..." : "Excluir treino de força"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
