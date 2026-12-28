"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Dumbbell, Plus, RefreshCw } from "lucide-react";
import { Header } from "@/components/header";
import { PerformanceCard } from "@/components/ui/performance-card";
import { Button } from "@/components/ui/button";
import { getStrengthWorkouts } from "@/lib/api/strength-workouts";
import type { StrengthWorkout } from "@/lib/api/types";
import { formatStrengthWorkoutDate } from "@/lib/strength-workout-form";
import { cn } from "@/lib/utils";

export default function StrengthWorkoutsPage() {
  const [workouts, setWorkouts] = useState<StrengthWorkout[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    getStrengthWorkouts()
      .then((data) => {
        if (active) setWorkouts(data);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <Header
          title="Treinos de força"
          subtitle="Seus treinos de força, independentes do Plano de corrida"
        />
        <Link
          href="/strength-workouts/new"
          className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-[700] tracking-[0.05em] text-on-primary shadow-sm transition-all duration-200 hover:brightness-110"
        >
          <Plus size={16} /> Novo treino de força
        </Link>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      )}

      {!loading && error && (
        <div className="max-w-xl rounded-lg border border-error/30 bg-error-container px-5 py-4">
          <p role="alert" className="font-geist text-sm text-on-error-container">
            Não foi possível carregar seus treinos de força. Tente novamente.
          </p>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            <RefreshCw size={16} /> Tentar novamente
          </Button>
        </div>
      )}

      {!loading && !error && workouts.length === 0 && (
        <PerformanceCard label="Treinos de força">
          <div className="flex flex-col items-start gap-3 py-4">
            <p className="font-geist text-sm text-on-surface-variant">
              Você ainda não tem treinos de força.
            </p>
            <Link
              href="/strength-workouts/new"
              className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-[700] tracking-[0.05em] text-on-primary shadow-sm transition-all duration-200 hover:brightness-110"
            >
              <Plus size={16} /> Criar treino de força
            </Link>
          </div>
        </PerformanceCard>
      )}

      {!loading && !error && workouts.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {workouts.map((workout) => (
            <PerformanceCard
              key={workout.id}
              label={formatStrengthWorkoutDate(workout.date)}
              icon={<Dumbbell size={14} className="text-primary" />}
              action={
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
                    workout.completed
                      ? "bg-primary/10 text-primary"
                      : "bg-surface-container-high text-on-surface-variant",
                  )}
                >
                  {workout.completed ? "Feito" : "Planejado"}
                </span>
              }
            >
              <h2 className="font-sora text-lg font-bold text-on-surface">
                {workout.name}
              </h2>
              <p className="mt-1 font-geist text-sm text-on-surface-variant">
                {workout.exercises.length}{" "}
                {workout.exercises.length === 1 ? "exercício" : "exercícios"}
              </p>
              <Link
                href={`/strength-workouts/${workout.id}`}
                className="mt-4 inline-flex items-center justify-center gap-2 rounded-md border border-outline bg-transparent px-4 py-2 text-sm font-[700] tracking-[0.05em] text-on-surface transition-colors hover:bg-surface-container"
              >
                Ver treino
              </Link>
            </PerformanceCard>
          ))}
        </div>
      )}
    </div>
  );
}
