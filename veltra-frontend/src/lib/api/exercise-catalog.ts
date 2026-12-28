"use client";

import { api, BASE_URL } from "./client";
import type { ExerciseCatalogItem } from "./types";

export function searchExerciseCatalog(
  query: string,
): Promise<ExerciseCatalogItem[]> {
  return api.get<ExerciseCatalogItem[]>(
    `/exercise-catalog?q=${encodeURIComponent(query)}`,
  );
}

export function exerciseCatalogImageUrl(id: string): string {
  return `${BASE_URL}/exercise-catalog/${encodeURIComponent(id)}/image`;
}
