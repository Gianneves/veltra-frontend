"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Dumbbell, Plus, RefreshCw } from "lucide-react";
import { Header } from "@/components/header";
import { PerformanceCard } from "@/components/ui/performance-card";
import { DataDisplay } from "@/components/ui/data-display";
import { Button } from "@/components/ui/button";
import { getStrengthWorkouts } from "@/lib/api/strength-workouts";
import type { StrengthWorkout } from "@/lib/api/types";
import { formatLocalDateLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function StrengthWorkoutsPage() {
  const router = useRouter();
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
        <Button onClick={() => router.push("/strength-workouts/new")}>
          <Plus size={16} /> Novo treino de força
        </Button>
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
            <Button onClick={() => router.push("/strength-workouts/new")}>
              <Plus size={16} /> Criar treino de força
            </Button>
          </div>
        </PerformanceCard>
      )}

      {!loading && !error && workouts.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {workouts.map((workout) => (
            <PerformanceCard
              key={workout.id}
              label={formatLocalDateLabel(workout.date)}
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
              <div className="mt-2">
                <DataDisplay
                  size="sm"
                  value={String(workout.exercises.length)}
                  unit={
                    workout.exercises.length === 1 ? "exercício" : "exercícios"
                  }
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => router.push(`/strength-workouts/${workout.id}`)}
              >
                Ver treino
              </Button>
            </PerformanceCard>
          ))}
        </div>
      )}
    </div>
  );
}
