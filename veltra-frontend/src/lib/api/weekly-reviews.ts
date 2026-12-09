"use client";

import { api, type ApiError } from "./client";
import type { WeeklyReviewView } from "./types";

export function getWeeklyReview(
  weekStart: string,
): Promise<WeeklyReviewView> {
  return api.get<WeeklyReviewView>(
    `/weekly-reviews?weekStart=${encodeURIComponent(weekStart)}`,
  );
}

export function generateWeeklyReview(
  weekStart: string,
): Promise<WeeklyReviewView> {
  return api.post<WeeklyReviewView>("/weekly-reviews/generate", { weekStart });
}

export type DecideWeeklyReviewResult =
  | { ok: true; view: WeeklyReviewView }
  | { ok: false; status?: number; code?: string; message?: string };

export async function decideWeeklyReviewProposal(
  reviewId: string,
  proposalKey: string,
  decision: "applied" | "rejected",
  reason?: string,
): Promise<DecideWeeklyReviewResult> {
  try {
    const view = await api.post<WeeklyReviewView>(
      `/weekly-reviews/${reviewId}/proposals/${proposalKey}/decision`,
      { decision, reason },
    );
    return { ok: true, view };
  } catch (err) {
    const apiError = err as ApiError;
    return {
      ok: false,
      status: apiError.status,
      code: apiError.code,
      message:
        apiError.message ??
        "Não foi possível registrar a decisão. Tente novamente.",
    };
  }
}
