"use client";

import { api, type ApiError } from "./client";
import type { GuidanceDecisionValue, GuidanceReport } from "./types";

export function getGuidanceReports(
  conversationId: string,
): Promise<GuidanceReport[]> {
  return api.get<GuidanceReport[]>(
    `/health-guidance/reports?conversationId=${encodeURIComponent(conversationId)}`,
  );
}

export async function getActiveGuidanceReport(): Promise<GuidanceReport | null> {
  try {
    return await api.get<GuidanceReport | null>(
      "/health-guidance/reports/active",
    );
  } catch {
    return null;
  }
}

export type GuidanceDecisionError = {
  ok: false;
  status?: number;
  code?: string;
  message?: string;
};

export async function decideGuidanceProposal(
  reportId: string,
  proposalKey: string,
  decision: GuidanceDecisionValue,
  reason?: string,
): Promise<GuidanceReport | GuidanceDecisionError> {
  try {
    return await api.post<GuidanceReport>(
      `/health-guidance/reports/${reportId}/proposals/${proposalKey}/decision`,
      { decision, reason },
    );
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
