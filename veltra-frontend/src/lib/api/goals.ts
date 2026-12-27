"use client";

import { api } from "./client";
import { mockGoals } from "./mock";
import type {
  Goal,
  GoalAssessment,
  GoalSavePayload,
} from "./types";

const USE_MOCK = false;

export interface GoalAssessmentResult {
  ok: boolean;
  assessment?: GoalAssessment;
  code?: string;
  message?: string;
}

export interface GoalSaveResult {
  ok: boolean;
  goal?: Goal;
  code?: string;
  message?: string;
}

function extractRequestError(
  err: unknown,
  fallback: string,
): { code?: string; message: string } {
  const error = (
    typeof err === "object" && err !== null ? err : {}
  ) as { code?: unknown; message?: unknown };
  return {
    code: typeof error.code === "string" ? error.code : undefined,
    message:
      typeof error.message === "string" && error.message.length > 0
        ? error.message
        : fallback,
  };
}

function goalRequestError(err: unknown, fallback: string): GoalSaveResult {
  return { ok: false, ...extractRequestError(err, fallback) };
}

export function findCurrentGoal(goals: Goal[]): Goal | null {
  return goals.find((item) => item.status !== "superseded") ?? null;
}

export async function getGoals(): Promise<Goal[]> {
  if (USE_MOCK) return Promise.resolve(mockGoals);
  return api.get<Goal[]>("/goals");
}

export async function assessGoal(
  data: GoalSavePayload & { goalId?: string },
): Promise<GoalAssessmentResult> {
  if (USE_MOCK) {
    return {
      ok: true,
      assessment: {
        coachAvailable: true,
        summary:
          "Revisei sua Meta com os seus dados recentes. Está tudo coerente com o seu histórico — confirme para salvar sua Meta.",
        evidence: {
          recentBestEfforts: [],
          recentForm: null,
          declaredBenchmark: null,
          verifiedBenchmark: null,
          declaredLongestRun: null,
          demonstratedLongestRun: null,
          level: "beginner",
          weeksToGoal: null,
        },
        inconsistencies: [],
      },
    };
  }
  try {
    const assessment = await api.post<GoalAssessment>(
      "/goals/assessment",
      data,
    );
    return { ok: true, assessment };
  } catch (err) {
    return {
      ok: false,
      ...extractRequestError(
        err,
        "Não foi possível gerar a Avaliação do coach agora. Tente novamente.",
      ),
    };
  }
}

export async function createGoal(data: GoalSavePayload): Promise<GoalSaveResult> {
  if (USE_MOCK) return { ok: true, goal: mockGoals[0] ?? undefined };
  try {
    return { ok: true, goal: await api.post<Goal>("/goals", data) };
  } catch (err) {
    console.error("createGoal error:", err);
    return goalRequestError(
      err,
      "Não foi possível criar sua Meta agora. Tente novamente.",
    );
  }
}

export async function updateGoal(
  id: string,
  data: GoalSavePayload,
): Promise<GoalSaveResult> {
  try {
    return { ok: true, goal: await api.put<Goal>(`/goals/${id}`, data) };
  } catch (err) {
    console.error("updateGoal error:", err);
    return goalRequestError(
      err,
      "Não foi possível atualizar sua Meta agora. Tente novamente.",
    );
  }
}

export async function retryGoal(goalId: string): Promise<GoalSaveResult> {
  try {
    return { ok: true, goal: await api.post<Goal>(`/goals/${goalId}/retry`) };
  } catch (err) {
    console.error("retryGoal error:", err);
    return goalRequestError(
      err,
      "Não foi possível tentar gerar seu Plano novamente. Tente novamente.",
    );
  }
}

export async function deleteGoal(id: string): Promise<boolean> {
  try {
    await api.del<Goal>(`/goals/${id}`);
    return true;
  } catch (err) {
    console.error("deleteGoal error:", err);
    return false;
  }
}
