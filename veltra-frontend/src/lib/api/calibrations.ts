"use client";

import { api, type ApiError } from "./client";
import type { CalibrationView } from "./types";

export function getCurrentCalibration(): Promise<CalibrationView> {
  return api.get<CalibrationView>("/training-plans/calibration");
}

export function retryCalibration(): Promise<CalibrationView> {
  return api.post<CalibrationView>("/training-plans/calibration/retry");
}

export type CalibrationDecisionError = {
  ok: false;
  status?: number;
  code?: string;
  message?: string;
};

const DECISION_ERROR_MESSAGES: Record<string, string> = {
  AGE_POLICY:
    "A Calibração não pôde ser aplicada porque o plano ultrapassaria os limites de treino para a sua idade. Nada foi alterado.",
  CALIBRATION_NOT_APPLICABLE:
    "Esta Calibração do plano não está mais disponível para decisão. Nada foi alterado.",
  CALIBRATION_NOT_READY:
    "Esta Calibração do plano ainda não tem uma proposta para decidir.",
  CALIBRATION_DECIDED: "Esta Calibração do plano já foi decidida.",
  INVALID_CALIBRATION_DECISION:
    "Escolha uma decisão válida para a Calibração do plano.",
  CALIBRATION_NOT_FOUND: "Calibração do plano não encontrada.",
};

export async function decideCalibration(
  calibrationId: string,
  decision: "applied" | "rejected",
  reason?: string,
): Promise<CalibrationView | CalibrationDecisionError> {
  try {
    return await api.post<CalibrationView>(
      `/training-plans/calibration/${encodeURIComponent(calibrationId)}/decision`,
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
        (apiError.code ? DECISION_ERROR_MESSAGES[apiError.code] : undefined) ??
        "Não foi possível registrar a decisão da Calibração do plano. Tente novamente.",
    };
  }
}
