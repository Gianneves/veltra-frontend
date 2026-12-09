"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity as ActivityIcon,
  ArrowRight,
  CalendarClock,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Flame,
  Heart,
  HeartPulse,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Header } from "@/components/header";
import { PerformanceCard } from "@/components/ui/performance-card";
import { DataDisplay } from "@/components/ui/data-display";
import { StatItem } from "@/components/ui/stat-item";
import { HealthAlertList, HealthDisclaimer } from "@/components/ui/health-alerts";
import { getActivities } from "@/lib/api/activities";
import { getHealthOverview } from "@/lib/api/health";
import { getPlanByWeek, getTrainingPlan } from "@/lib/api/training";
import { getWeeklyStats } from "@/lib/api/analytics";
import { getLatestWeeklyReview } from "@/lib/api/weekly-reviews";
import {
  formatActivityDate,
  formatPace,
  formatPaceFromMps,
  formatTime,
} from "@/lib/format";
import {
  DAY_ORDER,
  typeColors,
  typeIcons,
  typeLabels,
} from "@/lib/training-display";
import { cn } from "@/lib/utils";
import type {
  Activity,
  HealthOverview,
  TrainingPlan,
  TrainingSession,
  WeeklyReview,
  WeeklyReviewLatest,
  WeeklyStats,
} from "@/lib/api/types";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const REVIEW_STATUS_LABELS: Record<WeeklyReview["status"], string> = {
  pending: "Em preparação",
  partial: "Balanço parcial",
  final: "Balanço final",
  failed: "Precisa de uma nova tentativa",
};

const REVIEW_STATUS_BADGES: Record<WeeklyReview["status"], string> = {
  pending: "bg-amber-100 text-amber-800",
  partial: "bg-amber-100 text-amber-800",
  final: "bg-emerald-100 text-emerald-700",
  failed: "bg-red-100 text-red-700",
};

function weekRangeLabel(weekStart: string): string {
  const start = new Date(weekStart);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const format = (date: Date) =>
    date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  return `${format(start)} a ${format(end)}`;
}

function sessionDayOrder(session: TrainingSession): number {
  return session.dayOrder ?? DAY_ORDER[session.day] ?? 0;
}

function isWorkout(session: TrainingSession): boolean {
  return session.type !== "rest";
}

function relativeDayLabel(
  session: TrainingSession,
  isNextWeek: boolean,
  todayOrder: number,
): string {
  if (isNextWeek) return `Próxima ${session.day}`;

  const order = sessionDayOrder(session);
  if (order === todayOrder) return "Hoje";
  if (order === (todayOrder + 1) % 7) return "Amanhã";
  return session.day;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [plan, setPlan] = useState<TrainingPlan | null>(null);
  const [nextWeekPlan, setNextWeekPlan] = useState<TrainingPlan | null>(null);
  const [weekly, setWeekly] = useState<WeeklyStats | null>(null);
  const [health, setHealth] = useState<HealthOverview | null>(null);
  const [latest, setLatest] = useState<WeeklyReviewLatest | null>(null);
  const [latestLoading, setLatestLoading] = useState(true);
  const [latestError, setLatestError] = useState("");

  useEffect(() => {
    let active = true;

    getActivities().then((acts) => {
      if (!active) return;
      const sorted = [...acts].sort(
        (a, b) =>
          new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
      );
      setActivities(sorted);
    });

    getTrainingPlan().then((current) => {
      if (!active) return;
      setPlan(current);

      if (!current?.weekStart) return;
      const nextWeekStart = new Date(
        new Date(current.weekStart).getTime() + WEEK_MS,
      ).toISOString();

      getPlanByWeek(nextWeekStart).then((next) => {
        if (active) setNextWeekPlan(next);
      });
    });

    getWeeklyStats().then((stats) => {
      if (active) setWeekly(stats);
    });

    getHealthOverview().then((overview) => {
      if (active) setHealth(overview);
    });

    getLatestWeeklyReview()
      .then((data) => {
        if (active) setLatest(data);
      })
      .catch(() => {
        if (active) {
          setLatestError("Não foi possível carregar o balanço semanal.");
        }
      })
      .finally(() => {
        if (active) setLatestLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const retryLatest = () => {
    setLatestLoading(true);
    setLatestError("");
    getLatestWeeklyReview()
      .then(setLatest)
      .catch(() =>
        setLatestError("Não foi possível carregar o balanço semanal."),
      )
      .finally(() => setLatestLoading(false));
  };

  const todayOrder = (new Date().getDay() + 6) % 7;

  const { nextSession, nextSessionIsNextWeek } = useMemo(() => {
    const byDay = (sessions: TrainingSession[]) =>
      [...sessions].sort((a, b) => sessionDayOrder(a) - sessionDayOrder(b));

    const upcoming = byDay(
      (plan?.sessions ?? []).filter(
        (session) =>
          isWorkout(session) &&
          !session.completed &&
          sessionDayOrder(session) >= todayOrder,
      ),
    );

    if (upcoming.length > 0) {
      return { nextSession: upcoming[0], nextSessionIsNextWeek: false };
    }

    const nextWeek = byDay(
      (nextWeekPlan?.sessions ?? []).filter(
        (session) => isWorkout(session) && !session.completed,
      ),
    );

    return {
      nextSession: nextWeek[0] ?? null,
      nextSessionIsNextWeek: nextWeek.length > 0,
    };
  }, [plan, nextWeekPlan, todayOrder]);

  const lastRuns = activities.slice(0, 3);
  const totalKm =
    activities.reduce((sum, activity) => sum + activity.distance, 0) / 1000;
  const plannedWeekKm = (plan?.plannedWeeklyKm ?? 0) / 1000;
  const weekDistanceKm = (weekly?.totalDistance ?? 0) / 1000;
  const weekProgress =
    plannedWeekKm > 0
      ? Math.min(100, (weekDistanceKm / plannedWeekKm) * 100)
      : 0;

  return (
    <div>
      <Header
        title={`Olá, ${user?.name?.split(" ")[0] ?? "Corredor"}!`}
        subtitle="Resumo da sua semana de treinos"
      />

      {health && health.age === null && (
        <Link
          href="/profile"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 px-5 py-4 transition-colors hover:bg-primary/10"
        >
          <span className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <UserRound size={16} />
            </span>
            <span>
              <span className="block font-sora text-sm font-semibold text-on-surface">
                Complete seu perfil
              </span>
              <span className="block font-geist text-xs text-on-surface-variant">
                Informe sua data de nascimento para limites de treino e alertas de
                saúde personalizados.
              </span>
            </span>
          </span>
          <ArrowRight size={16} className="text-primary" />
        </Link>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        <PerformanceCard
          label="Esta Semana"
          icon={<CalendarDays size={14} className="text-primary" />}
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="font-geist text-[11px] uppercase tracking-wide text-on-surface-variant">
                  Realizado
                </p>
                <DataDisplay
                  value={weekDistanceKm.toFixed(1)}
                  unit="km"
                  size="lg"
                />
              </div>
              <p className="font-geist text-xs text-on-surface-variant">
                {weekly?.runCount ?? 0} corridas &bull;{" "}
                {formatTime(weekly?.totalTime ?? 0)}
              </p>
            </div>

            {plannedWeekKm > 0 ? (
              <div className="space-y-1.5">
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${weekProgress}%` }}
                  />
                </div>
                <p className="font-geist text-[11px] text-on-surface-variant">
                  {Math.round(weekProgress)}% do planejado &bull; meta de{" "}
                  {plannedWeekKm.toFixed(0)}km
                </p>
              </div>
            ) : (
              <p className="font-geist text-[11px] text-on-surface-variant">
                Sem plano ativo para esta semana
              </p>
            )}
          </div>
        </PerformanceCard>

        <PerformanceCard
          label="Total de Corridas"
          icon={<Flame size={14} className="text-primary" />}
        >
          <div className="space-y-2">
            <DataDisplay
              value={`${activities.length}`}
              unit="corridas"
              size="lg"
            />
            <p className="font-geist text-xs text-on-surface-variant">
              {totalKm.toFixed(0)}km acumulados no histórico
            </p>
          </div>
        </PerformanceCard>

        <PerformanceCard
          label="Próximo Treino"
          icon={<CalendarClock size={14} className="text-primary" />}
          className="border-primary/30 bg-gradient-to-br from-primary/5 via-surface-container-lowest to-surface-container-lowest"
        >
          {nextSession ? (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                      typeColors[nextSession.type],
                    )}
                  >
                    <img
                      src={typeIcons[nextSession.type]}
                      alt=""
                      className="h-3.5 w-3.5"
                    />
                    {typeLabels[nextSession.type]}
                  </span>
                  <p className="mt-2 font-sora text-lg font-semibold text-on-surface">
                    {relativeDayLabel(
                      nextSession,
                      nextSessionIsNextWeek,
                      todayOrder,
                    )}
                  </p>
                </div>
                <span className="shrink-0 font-geist text-[11px] text-on-surface-variant">
                  {nextSessionIsNextWeek ? "Próxima semana" : "Esta semana"}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-baseline gap-4">
                  <DataDisplay
                    value={(nextSession.plannedDistance / 1000).toFixed(1)}
                    unit="km"
                    size="md"
                  />
                  {nextSession.plannedPace > 0 && (
                    <span className="font-geist text-sm text-on-surface-variant">
                      {formatPace(nextSession.plannedPace)}/km
                    </span>
                  )}
                </div>
                <Link
                  href="/training-plan"
                  className="inline-flex items-center gap-1 font-geist text-sm font-medium text-primary transition-colors hover:text-primary-hover"
                >
                  Ver plano <ArrowRight size={16} />
                </Link>
              </div>

              {nextSession.notes && (
                <p className="line-clamp-2 font-geist text-xs text-on-surface-variant">
                  {nextSession.notes}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="font-geist text-sm text-on-surface-variant">
                {plan
                  ? "Nenhum treino restante nesta semana."
                  : "Você ainda não tem um plano ativo."}
              </p>
              <Link
                href={plan ? "/training-plan" : "/goal"}
                className="inline-flex items-center gap-1 font-geist text-sm font-medium text-primary transition-colors hover:text-primary-hover"
              >
                {plan ? "Ver plano" : "Definir meta"} <ArrowRight size={16} />
              </Link>
            </div>
          )}
        </PerformanceCard>
      </div>

      {latestLoading && (
        <PerformanceCard
          label="Balanço Semanal"
          icon={<ClipboardList size={14} className="text-primary" />}
          className="mt-6"
        >
          <p className="font-geist text-sm text-on-surface-variant">
            Carregando o balanço da semana...
          </p>
        </PerformanceCard>
      )}

      {!latestLoading && latestError && (
        <PerformanceCard
          label="Balanço Semanal"
          icon={<ClipboardList size={14} className="text-primary" />}
          className="mt-6"
        >
          <div className="space-y-3">
            <p className="font-geist text-sm text-on-surface-variant">
              {latestError}
            </p>
            <button
              type="button"
              onClick={retryLatest}
              className="font-geist text-sm font-medium text-primary transition-colors hover:text-primary-hover"
            >
              Tentar novamente
            </button>
          </div>
        </PerformanceCard>
      )}

      {!latestLoading && !latestError && latest?.review && latest.weekStart && (
        <PerformanceCard
          label="Balanço Semanal"
          icon={<ClipboardList size={14} className="text-primary" />}
          className="mt-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-sora text-sm font-semibold text-on-surface">
                {weekRangeLabel(latest.weekStart)}
              </span>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                  REVIEW_STATUS_BADGES[latest.review.status],
                )}
              >
                {REVIEW_STATUS_LABELS[latest.review.status]}
              </span>
            </div>
            <Link
              href={`/training-plan?week=${encodeURIComponent(latest.weekStart)}`}
              className="inline-flex items-center gap-1 font-geist text-sm font-medium text-primary transition-colors hover:text-primary-hover"
            >
              Abrir no plano <ArrowRight size={16} />
            </Link>
          </div>
        </PerformanceCard>
      )}

      {!latestLoading &&
        !latestError &&
        latest &&
        !latest.review &&
        !latest.currentWeek.hasPlan && (
          <PerformanceCard
            label="Semana sem plano"
            icon={<ClipboardList size={14} className="text-primary" />}
            className="mt-6"
          >
            <div className="space-y-3">
              <p className="font-geist text-sm text-on-surface-variant">
                Esta semana ainda não tem plano de treino, então não há balanço
                para mostrar. Defina sua meta ou gere o plano para começar.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <Link
                  href="/goal"
                  className="inline-flex items-center gap-1 font-geist text-sm font-medium text-primary transition-colors hover:text-primary-hover"
                >
                  Definir meta <ArrowRight size={16} />
                </Link>
                <Link
                  href="/training-plan"
                  className="inline-flex items-center gap-1 font-geist text-sm font-medium text-primary transition-colors hover:text-primary-hover"
                >
                  Ir para o plano <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          </PerformanceCard>
        )}

      {health && health.alerts.length > 0 && (
        <PerformanceCard
          label="Saúde & Segurança"
          icon={<HeartPulse size={14} className="text-primary" />}
          className="mt-6"
        >
          <HealthAlertList alerts={health.alerts} />
          {health.disclaimer && (
            <HealthDisclaimer text={health.disclaimer} className="mt-4" />
          )}
        </PerformanceCard>
      )}

      <PerformanceCard
        label="Últimas Corridas"
        icon={<ActivityIcon size={14} className="text-primary" />}
        action={
          lastRuns.length > 0 ? (
            <Link
              href="/activities"
              className="font-geist text-xs font-medium text-primary transition-colors hover:text-primary-hover"
            >
              Ver todas
            </Link>
          ) : undefined
        }
        className="mt-6"
      >
        {lastRuns.length > 0 ? (
          <div className="divide-y divide-surface-container-high">
            {lastRuns.map((activity) => (
              <Link
                key={activity.id}
                href={`/activities/${activity.id}`}
                className="group flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <ActivityIcon size={16} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-sora text-sm font-semibold text-on-surface transition-colors group-hover:text-primary">
                      {activity.name}
                    </p>
                    <p className="font-geist text-xs text-on-surface-variant">
                      {formatActivityDate(activity.startDate)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-5">
                  <StatItem
                    align="right"
                    label="distância"
                    value={`${(activity.distance / 1000).toFixed(1)}km`}
                  />
                  <StatItem
                    align="right"
                    label="ritmo"
                    value={`${formatPaceFromMps(activity.averageSpeed)}/km`}
                  />
                  <StatItem
                    align="right"
                    label="tempo"
                    value={formatTime(activity.movingTime)}
                  />
                  <span className="hidden items-center gap-1 font-geist text-sm text-on-surface-variant sm:flex">
                    <Heart size={13} className="text-primary" />
                    {activity.averageHeartrate != null
                      ? activity.averageHeartrate
                      : "-"}
                  </span>
                  <ChevronRight
                    size={16}
                    className="text-surface-container-highest transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  />
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="font-geist text-sm text-on-surface-variant">
            Nenhuma corrida registrada ainda.
          </p>
        )}
      </PerformanceCard>
    </div>
  );
}
