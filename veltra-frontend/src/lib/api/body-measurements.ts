"use client";

import { api } from "./client";
import type { BodyMeasurementInput, BodyMeasurementsView } from "./types";

export function getBodyMeasurements(): Promise<BodyMeasurementsView> {
  return api.get<BodyMeasurementsView>("/body-measurements");
}

export function saveBodyMeasurement(
  date: string,
  values: BodyMeasurementInput,
): Promise<BodyMeasurementsView> {
  return api.put<BodyMeasurementsView>(
    `/body-measurements/${encodeURIComponent(date)}`,
    values,
  );
}

export function deleteBodyMeasurement(
  date: string,
): Promise<BodyMeasurementsView> {
  return api.del<BodyMeasurementsView>(
    `/body-measurements/${encodeURIComponent(date)}`,
  );
}

export function acceptBodyMeasurementsConsent(): Promise<BodyMeasurementsView> {
  return api.post<BodyMeasurementsView>("/body-measurements/consent");
}

export function revokeBodyMeasurementsConsent(): Promise<BodyMeasurementsView> {
  return api.del<BodyMeasurementsView>("/body-measurements/consent");
}
