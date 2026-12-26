"use client";

import { api } from "./client";
import type { CoachUpdateItem, CoachUpdatesStatus } from "./types";

export function getCoachUpdates(): Promise<CoachUpdatesStatus> {
  return api.get<CoachUpdatesStatus>("/coach/updates");
}

export function markCoachUpdatesSeen(
  items: CoachUpdateItem[],
): Promise<CoachUpdatesStatus> {
  return api.post<CoachUpdatesStatus>("/coach/updates/seen", { items });
}
