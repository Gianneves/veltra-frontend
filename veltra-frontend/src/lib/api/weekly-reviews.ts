"use client";

import { api } from "./client";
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
