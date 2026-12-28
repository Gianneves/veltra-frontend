"use client";

import { api, type ApiError } from "./client";
import type {
  StrengthWorkout,
  StrengthWorkoutDetail,
  StrengthWorkoutMutationResult,
  StrengthWorkoutSavePayload,
  StrengthWorkoutUpdatePayload,
} from "./types";

const ERROR_MESSAGES: Record<string, string> = {
  INVALID_STRENGTH_DATE: "Informe uma data válida no formato AAAA-MM-DD.",
  INVALID_STRENGTH_WORKOUT:
    "O treino de força precisa de nome, pelo menos um exercício e valores válidos.",
  STRENGTH_WORKOUT_DATE_TAKEN: "Já existe um treino de força nesta data.",
  STRENGTH_WORKOUT_NOT_FOUND: "Treino de força não encontrado.",
};

function statusMessage(status: number): string | undefined {
  if (status === 400)
    return "Dados inválidos para o treino de força. Confira os valores e tente novamente.";
  if (status === 404) return "Treino de força não encontrado.";
  return undefined;
}

function mutationError(
  err: unknown,
  fallback: string,
): StrengthWorkoutMutationResult {
  const error = (typeof err === "object" && err !== null ? err : {}) as Partial<ApiError>;
  const status = typeof error.status === "number" ? error.status : 0;
  const code = typeof error.code === "string" ? error.code : undefined;
  // Sem corpo JSON o client devolve o statusText; só a mensagem de erro de regra
  // (com `code`) em pt-BR deve prevalecer sobre o fallback.
  const serverMessage =
    code !== undefined &&
    typeof error.message === "string" &&
    error.message.length > 0
      ? error.message
      : undefined;
  const workoutId =
    typeof error.workoutId === "string" ? error.workoutId : undefined;

  return {
    ok: false,
    code,
    workoutId,
    message:
      serverMessage ??
      (code ? ERROR_MESSAGES[code] : undefined) ??
      statusMessage(status) ??
      fallback,
  };
}

export function getStrengthWorkouts(): Promise<StrengthWorkout[]> {
  return api.get<StrengthWorkout[]>("/strength-workouts");
}

export function getStrengthWorkoutByDate(
  date: string,
): Promise<StrengthWorkout | null> {
  return api.get<StrengthWorkout | null>(
    `/strength-workouts/by-date?date=${encodeURIComponent(date)}`,
  );
}

export function getStrengthWorkout(
  id: string,
): Promise<StrengthWorkoutDetail> {
  return api.get<StrengthWorkoutDetail>(
    `/strength-workouts/${encodeURIComponent(id)}`,
  );
}

export async function createStrengthWorkout(
  payload: StrengthWorkoutSavePayload,
): Promise<StrengthWorkoutMutationResult> {
  try {
    const workout = await api.post<StrengthWorkoutDetail>(
      "/strength-workouts",
      payload,
    );
    return { ok: true, workout };
  } catch (err) {
    return mutationError(
      err,
      "Não foi possível salvar o treino de força. Tente novamente.",
    );
  }
}

export async function updateStrengthWorkout(
  id: string,
  payload: StrengthWorkoutUpdatePayload,
): Promise<StrengthWorkoutMutationResult> {
  try {
    const workout = await api.put<StrengthWorkoutDetail>(
      `/strength-workouts/${encodeURIComponent(id)}`,
      payload,
    );
    return { ok: true, workout };
  } catch (err) {
    return mutationError(
      err,
      "Não foi possível salvar as alterações do treino de força. Tente novamente.",
    );
  }
}

export async function completeStrengthWorkout(
  id: string,
): Promise<StrengthWorkoutMutationResult> {
  try {
    const workout = await api.post<StrengthWorkoutDetail>(
      `/strength-workouts/${encodeURIComponent(id)}/complete`,
    );
    return { ok: true, workout };
  } catch (err) {
    return mutationError(
      err,
      "Não foi possível marcar o treino de força como feito. Tente novamente.",
    );
  }
}

export async function uncompleteStrengthWorkout(
  id: string,
): Promise<StrengthWorkoutMutationResult> {
  try {
    const workout = await api.post<StrengthWorkoutDetail>(
      `/strength-workouts/${encodeURIComponent(id)}/uncomplete`,
    );
    return { ok: true, workout };
  } catch (err) {
    return mutationError(
      err,
      "Não foi possível desfazer a conclusão do treino de força. Tente novamente.",
    );
  }
}

export async function copyStrengthWorkout(
  id: string,
  date: string,
): Promise<StrengthWorkoutMutationResult> {
  try {
    const workout = await api.post<StrengthWorkoutDetail>(
      `/strength-workouts/${encodeURIComponent(id)}/copy`,
      { date },
    );
    return { ok: true, workout };
  } catch (err) {
    return mutationError(
      err,
      "Não foi possível copiar o treino de força. Tente novamente.",
    );
  }
}

export async function deleteStrengthWorkout(
  id: string,
): Promise<StrengthWorkoutMutationResult> {
  try {
    await api.del<{ deleted: boolean; id: string }>(
      `/strength-workouts/${encodeURIComponent(id)}`,
    );
    return { ok: true };
  } catch (err) {
    return mutationError(
      err,
      "Não foi possível excluir o treino de força. Tente novamente.",
    );
  }
}
