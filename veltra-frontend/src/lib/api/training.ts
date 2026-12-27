"use client";

import { api, type ApiError } from "./client";
import { mockTrainingPlan } from "./mock";
import type { TrainingPattern, TrainingPlan, TrainingSession } from "./types";

const USE_MOCK = false;

export async function getTrainingPlan(): Promise<TrainingPlan | null> {
  if (USE_MOCK) return Promise.resolve(mockTrainingPlan);
  try {
    return await api.get<TrainingPlan>("/training-plans/current");
  } catch {
    return null;
  }
}

export async function getAllPlans(): Promise<TrainingPlan[]> {
  const { plans } = await getAllPlansResult();
  return plans;
}

export async function getAllPlansResult(): Promise<{
  plans: TrainingPlan[];
  error: boolean;
}> {
  if (USE_MOCK) return { plans: [mockTrainingPlan], error: false };
  try {
    return { plans: await api.get<TrainingPlan[]>("/training-plans"), error: false };
  } catch {
    return { plans: [], error: true };
  }
}

export async function getPlanByWeek(weekStart: string): Promise<TrainingPlan | null> {
  try {
    return await api.get<TrainingPlan>(`/training-plans/by-week?weekStart=${weekStart}`);
  } catch {
    return null;
  }
}

export async function getTrainingPattern(): Promise<TrainingPattern | null> {
  try {
    return await api.get<TrainingPattern>("/training-plans/pattern");
  } catch {
    return null;
  }
}

export interface RegeneratePlanResult {
  ok: boolean;
  regenerated?: boolean;
  weeks?: number;
  reason?: string;
  code?: string;
  message?: string;
}

export async function regeneratePlan(
  benchmarkDate: string,
): Promise<RegeneratePlanResult> {
  try {
    const result = await api.post<{
      regenerated: boolean;
      weeks?: number;
      reason?: string;
    }>("/training-plans/regenerate", { benchmarkDate });
    return { ok: true, ...result };
  } catch (err) {
    const failure = sessionError(
      err,
      "Não foi possível regenerar o plano agora. Verifique se o backend está rodando.",
    );
    return {
      ok: false,
      code: failure.code,
      message: failure.message,
    };
  }
}

export interface SessionLinkResult extends ApplySessionResult {
  session?: TrainingSession;
}

export async function linkSessionActivity(
  planId: string,
  sessionId: string,
  activityId: string | null,
): Promise<SessionLinkResult> {
  try {
    const session = await api.put<TrainingSession>(
      `/training-plans/${planId}/sessions/${sessionId}/activity`,
      { activityId },
    );
    return { ok: true, session };
  } catch (err) {
    return sessionError(
      err,
      "Não foi possível atualizar o vínculo. Verifique se o backend está rodando.",
    );
  }
}

export async function updateSession(
  planId: string,
  sessionId: string,
  data: Partial<
    Pick<
      TrainingSession,
      "plannedDistance" | "plannedPace" | "type" | "day" | "notes"
    >
  > & { acknowledgeAgePolicy?: boolean }
): Promise<ApplySessionResult> {
  try {
    await api.put<TrainingSession>(`/training-plans/${planId}/sessions/${sessionId}`, data);
    return { ok: true };
  } catch (err) {
    return sessionError(err, "Não foi possível aplicar a mudança. Tente novamente.");
  }
}

export interface BatchSessionItem {
  sessionId: string;
  type?: TrainingSession["type"];
  plannedDistance?: number;
  plannedPace?: number;
  day?: string;
  notes?: string;
}

export async function applySessionsBatch(
  planId: string,
  items: BatchSessionItem[],
): Promise<ApplySessionResult> {
  try {
    await api.put<TrainingSession[]>(
      `/training-plans/${planId}/sessions/batch`,
      { items },
    );
    return { ok: true };
  } catch (err) {
    return sessionError(
      err,
      "Não foi possível aplicar as mudanças em lote. Nada foi alterado.",
    );
  }
}

export interface ApplySessionResult {
  ok: boolean;
  status?: number;
  code?: string;
  message?: string;
}

function sessionError(err: unknown, fallback: string): ApplySessionResult {
  const error = (typeof err === "object" && err !== null ? err : {}) as Partial<ApiError>;
  const status = typeof error.status === "number" ? error.status : 0;
  const code = typeof error.code === "string" ? error.code : undefined;
  // Só o erro de regra (com code) traz mensagem em pt-BR; sem corpo JSON o client
  // devolve o statusText, que não deve substituir o fallback por status.
  const serverMessage =
    code !== undefined &&
    typeof error.message === "string" &&
    error.message.length > 0
      ? error.message
      : undefined;

  return {
    ok: false,
    status,
    code,
    message: serverMessage ?? errorMessage(status, fallback),
  };
}

function errorMessage(status: number, fallback: string): string {
  if (status === 400)
    return "Mudança recusada pelo servidor. Confira os valores e tente de novo.";
  if (status === 404)
    return "Treino não encontrado no plano. Recarregue a semana e peça de novo.";
  return fallback;
}

export async function applySessionChange(
  planId: string,
  sessionId: string,
  data: Partial<
    Pick<
      TrainingSession,
      "plannedDistance" | "plannedPace" | "type" | "day" | "notes"
    >
  >,
): Promise<ApplySessionResult> {
  try {
    await api.put<TrainingSession>(
      `/training-plans/${planId}/sessions/${sessionId}`,
      data,
    );
    return { ok: true };
  } catch (err) {
    return sessionError(
      err,
      "Não foi possível aplicar a mudança. Tente novamente.",
    );
  }
}
