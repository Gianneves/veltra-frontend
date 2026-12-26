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

export async function decideCalibration(
  calibrationId: string,
  decision: "rejected",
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
        "Não foi possível registrar a decisão da Calibração do plano. Tente novamente.",
    };
  }
}
