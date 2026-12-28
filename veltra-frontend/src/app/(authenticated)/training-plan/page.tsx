"use client";

import { Fragment, Suspense, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Header } from "@/components/header";
import { PerformanceCard } from "@/components/ui/performance-card";
import { DataDisplay } from "@/components/ui/data-display";
import { Button } from "@/components/ui/button";
import { getActivities } from "@/lib/api/activities";
import { getHealthPolicy } from "@/lib/api/health";
import { findCurrentGoal, getGoals, retryGoal } from "@/lib/api/goals";
import {
  getAllPlans,
  getAllPlansResult,
  linkSessionActivity,
  regeneratePlan,
  updateSession,
  type SessionLinkResult,
} from "@/lib/api/training";
import type { Activity, Goal, TrainingPlan, TrainingSession } from "@/lib/api/types";
import {
  ChevronDown, ChevronUp, ChevronLeft, ChevronRight,
  CheckCircle2, Circle, Pencil, Check, X, RefreshCw, History, Link2, Unlink, Sparkles, AlertTriangle, Snowflake, Dumbbell,
} from "lucide-react";
import { getStrengthWorkouts } from "@/lib/api/strength-workouts";
import type { StrengthWorkout } from "@/lib/api/types";
import {
  formatDateInput,
  formatNumber,
  formatPace,
  shiftDateInput,
  validateBenchmarkDateInput,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { HealthDisclaimer } from "@/components/ui/health-alerts";
import { OrientationAlert } from "@/components/ui/orientation-alert";
import {
  ReturnSessionCard,
  type ReturnSessionFollowUp,
} from "@/components/ui/return-session-card";
import { WeeklyReviewCard } from "@/components/ui/weekly-review-card";
import { CalibrationCard } from "@/components/ui/calibration-card";
import { getActiveGuidanceReport } from "@/lib/api/health-guidance";
import type { GuidanceReport, HealthPolicy } from "@/lib/api/types";
import {
  DAY_ORDER,
  typeColors,
  typeIcons,
  typeLabels,
} from "@/lib/training-display";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";

function getCurrentWeekStart(): Date {
  const now = new Date();
  const start = new Date(now);
  start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  start.setHours(0, 0, 0, 0);
  return start;
}

function isCurrentWeek(weekStart: string): boolean {
  return sameWeekDay(weekStart, getCurrentWeekStart());
}

function isPastWeek(weekStart: string): boolean {
  return (
    dayTimestamp(parseWeekStart(weekStart)) <
    dayTimestamp(getCurrentWeekStart())
  );
}

function sameWeekDay(a: string | Date, b: string | Date): boolean {
  return dayTimestamp(parseWeekStart(a)) === dayTimestamp(parseWeekStart(b));
}

function parseWeekStart(value: string | Date): Date {
  if (typeof value === "string") {
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (dateOnly) {
      return new Date(
        Number(dateOnly[1]),
        Number(dateOnly[2]) - 1,
        Number(dateOnly[3])
      );
    }
  }
  return new Date(value);
}

function sessionDateInput(
  weekStart: string,
  session: TrainingSession
): string {
  const date = parseWeekStart(weekStart);
  const offset = session.dayOrder ?? DAY_ORDER[session.day] ?? 0;
  date.setDate(date.getDate() + offset);
  return formatDateInput(date);
}

function DayStrengthWorkout({
  workout,
  onOpen,
}: {
  workout: StrengthWorkout;
  onOpen: () => void;
}) {
  return (
    <div className="rounded-lg border border-surface-container-highest bg-surface-container-lowest p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="flex items-center gap-1.5 font-geist text-[11px] font-semibold uppercase tracking-[0.05em] text-on-surface-variant">
          <Dumbbell size={14} className="text-primary" />
          Treino de força
        </p>
        <span
          className={cn(
            "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
            workout.completed
              ? "bg-primary/10 text-primary"
              : "bg-surface-container-high text-on-surface-variant"
          )}
        >
          {workout.completed ? "Feito" : "Planejado"}
        </span>
      </div>
      <h3 className="mt-2 font-sora text-sm font-semibold text-on-surface">
        {workout.name}
      </h3>
      <Button variant="outline" size="sm" className="mt-3" onClick={onOpen}>
        Ver treino
      </Button>
    </div>
  );
}

function weekLabel(weekStart: string): string {
  const start = new Date(weekStart);
  const diffWeeks = Math.round(
    (start.getTime() - getCurrentWeekStart().getTime()) /
      (7 * 24 * 60 * 60 * 1000)
  );

  if (diffWeeks === 0) return "Esta Semana";
  if (diffWeeks === 1) return "Próxima Semana";
  if (diffWeeks === -1) return "Semana Passada";

  const dateStr = start.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  });
  return `Semana de ${dateStr}`;
}

function EditableField({
  value,
  label,
  onSave,
  type = "text",
}: {
  value: string;
  label: string;
  onSave: (val: string) => void;
  type?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const handleSave = () => {
    onSave(draft);
    setEditing(false);
  };

  const handleCancel = () => {
    setDraft(value);
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="flex items-center gap-1">
        <input
          type={type}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="w-20 rounded-lg bg-surface-container-highest border-0 px-2 py-1 text-xs outline-none focus:ring-1 focus:ring-primary"
          autoFocus
        />
        <button onClick={handleSave} className="text-primary hover:text-primary-hover">
          <Check size={14} />
        </button>
        <button onClick={handleCancel} className="text-on-surface-variant hover:text-on-surface">
          <X size={14} />
        </button>
      </div>
    );
  }

  const displayValue =
    type === "number" ? formatNumber(Number(value), 1) : value;

  return (
    <div className="flex items-center gap-1 group">
      <span>{displayValue}</span>
      <button
        onClick={() => setEditing(true)}
        className="opacity-0 group-hover:opacity-100 text-on-surface-variant hover:text-on-surface transition-opacity"
      >
        <Pencil size={12} />
      </button>
    </div>
  );
}

function adherenceInfo(session: TrainingSession): {
  label: string;
  className: string;
} {
  const plannedKm = session.plannedDistance / 1000;
  const actualKm = (session.actualDistance ?? 0) / 1000;
  const distDiff =
    plannedKm > 0 ? Math.abs(actualKm - plannedKm) / plannedKm : 0;
  const paceDiff =
    session.plannedPace > 0 && session.actualPace
      ? Math.abs(session.actualPace - session.plannedPace) /
        session.plannedPace
      : 0;

  if (distDiff <= 0.1 && paceDiff <= 0.05) {
    return { label: "No plano", className: "bg-emerald-100 text-emerald-700" };
  }
  if (distDiff <= 0.2 || paceDiff <= 0.1) {
    return { label: "Próximo", className: "bg-amber-100 text-amber-700" };
  }
  return { label: "Diferente", className: "bg-red-100 text-red-700" };
}

function SessionCard({
  session,
  planId,
  candidates,
  followUp,
  onLink,
  onUnlink,
  onUpdated,
}: {
  session: TrainingSession;
  planId: string;
  candidates: Activity[];
  followUp?: ReturnSessionFollowUp | null;
  onLink: (activityId: string) => Promise<SessionLinkResult>;
  onUnlink: () => Promise<SessionLinkResult>;
  onUpdated: () => void;
}) {
  const distKm = (session.plannedDistance / 1000).toFixed(1);
  const [showLink, setShowLink] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingMeters, setPendingMeters] = useState<number | null>(null);
  const [policyWarning, setPolicyWarning] = useState("");
  const [editError, setEditError] = useState("");
  const [linkError, setLinkError] = useState("");
  const adherence = adherenceInfo(session);
  const hasActual =
    session.completed && session.actualDistance !== null && session.actualDistance !== undefined;

  const saveEdit = async (
    data: Parameters<typeof updateSession>[2],
  ) => {
    setEditError("");
    const result = await updateSession(planId, session.id, data);
    if (!result.ok) {
      setEditError(
        result.message ?? "Não foi possível aplicar a mudança. Tente novamente.",
      );
      return;
    }
    onUpdated();
  };

  const handleSaveDistance = async (val: string) => {
    const meters = Math.round(parseFloat(val) * 1000);
    if (isNaN(meters)) return;

    setEditError("");
    const policy = await getHealthPolicy(meters / 1000);
    const assessment = policy?.assessment;
    const adjustment = policy?.planAdjustment;
    const exceedsAgeCap =
      adjustment?.maxLongRunKm !== undefined &&
      meters / 1000 > adjustment.maxLongRunKm;

    if (assessment && (!assessment.allowed || exceedsAgeCap)) {
      setPendingMeters(meters);
      setPolicyWarning(
        assessment.message ??
          adjustment?.reason ??
          "Distância acima do recomendado para a sua idade.",
      );
      setConfirmOpen(true);
      return;
    }

    await saveEdit({ plannedDistance: meters });
  };

  const handleConfirmDistance = async () => {
    if (pendingMeters === null) return;
    const meters = pendingMeters;
    setConfirmOpen(false);
    setPendingMeters(null);
    await saveEdit({ plannedDistance: meters, acknowledgeAgePolicy: true });
  };

  const handleSavePace = async (val: string) => {
    const parts = val.split(":").map(Number);
    const seconds = parts[0] * 60 + (parts[1] || 0);
    if (isNaN(seconds)) return;
    await saveEdit({ plannedPace: seconds });
  };

  const applyLinkAction = async (action: () => Promise<SessionLinkResult>) => {
    setLinkError("");
    const result = await action();
    if (!result.ok) {
      setLinkError(
        result.message ??
          "Não foi possível atualizar o vínculo. Tente novamente.",
      );
    }
  };

  return (
    <PerformanceCard label={session.day}>
      <div className="space-y-3">
        <div className="flex items-start justify-between">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
              typeColors[session.type]
            )}
          >
            <img src={typeIcons[session.type]} alt="" className="h-3.5 w-3.5" />
            {typeLabels[session.type]}
          </span>
          {session.completed ? (
            <CheckCircle2 className="text-primary" size={18} />
          ) : (
            <Circle className="text-surface-container-highest" size={18} />
          )}
        </div>
        {session.type !== "rest" && (
          <div className="flex gap-4">
            <div>
              <p className="text-xs text-on-surface-variant">Distância</p>
              <EditableField
                value={distKm}
                label="km"
                type="number"
                onSave={handleSaveDistance}
              />
            </div>
            {session.type === "benchmark" && session.plannedPace <= 0 ? (
              <div>
                <p className="text-xs text-on-surface-variant">Ritmo</p>
                <p className="text-xs text-on-surface">Sem pace prescrito</p>
              </div>
            ) : (
              <div>
                <p className="text-xs text-on-surface-variant">Ritmo</p>
                <EditableField
                  value={formatPace(session.plannedPace)}
                  label="pace"
                  onSave={handleSavePace}
                />
              </div>
            )}
          </div>
        )}

        {editError && (
          <p className="rounded-lg bg-error-container/60 px-2.5 py-1.5 font-geist text-xs text-on-error-container">
            {editError}
          </p>
        )}

        {linkError && (
          <p className="rounded-lg bg-error-container/60 px-2.5 py-1.5 font-geist text-xs text-on-error-container">
            {linkError}
          </p>
        )}

        {session.adjusted && session.type !== "rest" && (
          <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
            <AlertTriangle size={11} />
            {session.adjustmentNote ?? "Ajustado por excesso de volume"}
          </p>
        )}

        {hasActual && (
          <div className="rounded-xl bg-surface-container-highest/70 px-3 py-2 space-y-1">
            <div className="flex items-center justify-between">
              <p className="text-xs text-on-surface-variant">
                Realizado:{" "}
                <span className="font-medium text-on-surface">
                  {((session.actualDistance ?? 0) / 1000).toFixed(1)}km @{" "}
                  {formatPace(session.actualPace ?? 0)}/km
                </span>
              </p>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                  adherence.className
                )}
              >
                {adherence.label}
              </span>
            </div>
            <button
              onClick={() => void applyLinkAction(onUnlink)}
              className="inline-flex items-center gap-1 text-[11px] text-on-surface-variant hover:text-primary transition-colors"
            >
              <Unlink size={12} /> Desvincular atividade
            </button>
          </div>
        )}

        {!session.completed && session.type !== "rest" && (
          <div>
            <button
              onClick={() => setShowLink((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary-hover transition-colors"
            >
              <Link2 size={13} /> Vincular atividade
            </button>
            {showLink && (
              <div className="mt-2 space-y-1">
                {candidates.length === 0 && (
                  <p className="text-[11px] text-on-surface-variant">
                    {session.type === "benchmark" && session.plannedPace <= 0
                      ? "Nenhuma corrida feita depois do teste de 3 km para vincular."
                      : "Nenhuma atividade do Strava na semana para vincular."}
                  </p>
                )}
                {candidates.map((activity) => (
                  <button
                    key={activity.id}
                    onClick={() =>
                      void applyLinkAction(() => onLink(activity.id))
                    }
                    className="w-full rounded-lg bg-surface-container-highest px-2.5 py-1.5 text-left text-[11px] text-on-surface hover:bg-surface-container transition-colors"
                  >
                    {activity.name} · {(activity.distance / 1000).toFixed(1)}km
                    {activity.startDate
                      ? ` · ${new Date(activity.startDate).toLocaleDateString(
                          "pt-BR",
                          { day: "2-digit", month: "2-digit" }
                        )}`
                      : ""}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {session.notes && (
          <p className="text-xs text-on-surface-variant italic">{session.notes}</p>
        )}

        {followUp && (
          <ReturnSessionCard
            question={followUp.question}
            conversationId={followUp.conversationId}
          />
        )}

        <OrientationAlert />
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Distância acima do recomendado</AlertDialogTitle>
            <AlertDialogDescription>
              {policyWarning} Você pode ajustar mesmo assim, mas recomendamos
              conversar com um profissional antes de assumir esse esforço.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void handleConfirmDistance();
              }}
            >
              Ajustar mesmo assim
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PerformanceCard>
  );
}

const WEEKS_PER_PAGE = 5;

function dayTimestamp(date: Date): number {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  return day.getTime();
}

export default function TrainingPlanPage() {
  return (
    <Suspense
      fallback={
        <div>
          <Header title="Plano de Treino" subtitle="Sua programação semanal" />
          <p className="font-geist text-sm text-on-surface-variant">
            Carregando seu plano...
          </p>
        </div>
      }
    >
      <TrainingPlanContent />
    </Suspense>
  );
}

function TrainingPlanContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const weekParam = searchParams.get("week");
  const [plans, setPlans] = useState<TrainingPlan[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [expandedWeeks, setExpandedWeeks] = useState<Set<number>>(new Set([0]));
  const [page, setPage] = useState(0);
  const [regenOpen, setRegenOpen] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [regenBenchmarkDate, setRegenBenchmarkDate] = useState("");
  const [regenError, setRegenError] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [healthPolicy, setHealthPolicy] = useState<HealthPolicy | null>(null);
  const [activeReport, setActiveReport] = useState<GuidanceReport | null>(null);
  const [currentGoal, setCurrentGoal] = useState<Goal | null>(null);
  const [strengthWorkouts, setStrengthWorkouts] = useState<StrengthWorkout[]>([]);
  const [strengthError, setStrengthError] = useState(false);
  const [strengthReloadKey, setStrengthReloadKey] = useState(0);
  const strengthByDate = new Map(
    strengthWorkouts.map((workout) => [workout.date, workout])
  );

  const pastPlans = plans.filter((p) => isPastWeek(p.weekStart));
  const hasFuturePlans = plans.some((p) => !isPastWeek(p.weekStart));
  const currentPlan = plans.find((p) => isCurrentWeek(p.weekStart));
  const weekOnePlanId =
    [...plans].sort(
      (a, b) =>
        dayTimestamp(parseWeekStart(a.weekStart)) -
        dayTimestamp(parseWeekStart(b.weekStart)),
    )[0]?.id ?? null;
  const visiblePlans =
    showHistory || !hasFuturePlans ? plans : plans.filter((p) => !isPastWeek(p.weekStart));
  const awaitingBenchmark = currentGoal?.status === "pending_benchmark";
  const planFailed = currentGoal?.status === "plan_failed";
  const benchmarkFailed = currentGoal?.status === "benchmark_failed";
  const benchmarkDateOptional =
    healthPolicy?.age !== null &&
    healthPolicy?.age !== undefined &&
    healthPolicy.age < 12;

  const totalPages = Math.max(
    1,
    Math.ceil(visiblePlans.length / WEEKS_PER_PAGE)
  );

  const focusWeek = (
    data: TrainingPlan[],
    target: string | Date,
    withHistory: boolean
  ) => {
    const future = data.filter((p) => !isPastWeek(p.weekStart));
    const list = withHistory || future.length === 0 ? data : future;
    const index = list.findIndex((p) => sameWeekDay(p.weekStart, target));

    setPage(index >= 0 ? Math.floor(index / WEEKS_PER_PAGE) : 0);
    setExpandedWeeks(new Set([index >= 0 ? index : 0]));
  };

  const loadCurrentGoal = async () => {
    const goals = await getGoals().catch(() => [] as Goal[]);
    setCurrentGoal(findCurrentGoal(goals));
  };

  const loadPlansData = async () => {
    setLoading(true);
    setLoadError(false);
    const [result, acts] = await Promise.all([
      getAllPlansResult(),
      getActivities(),
      loadCurrentGoal(),
    ]);
    setActivities(acts);
    setLoading(false);

    if (result.error) {
      setLoadError(true);
      return;
    }

    setPlans(result.plans);
    if (!initialized) {
      const target = weekParam
        ? result.plans.find((p) => sameWeekDay(p.weekStart, weekParam))
        : undefined;

      if (target) {
        const past = isPastWeek(target.weekStart);
        setShowHistory(past);
        focusWeek(result.plans, target.weekStart, past);
      } else {
        focusWeek(result.plans, getCurrentWeekStart(), false);
      }
      setInitialized(true);
    }
  };

  useEffect(() => {
    void loadPlansData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (page > totalPages - 1) setPage(totalPages - 1);
  }, [visiblePlans.length, page, totalPages]);

  useEffect(() => {
    getHealthPolicy().then(setHealthPolicy);
  }, []);

  useEffect(() => {
    let active = true;
    void getActiveGuidanceReport().then((report) => {
      if (active) setActiveReport(report);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    getStrengthWorkouts()
      .then((data) => {
        if (!active) return;
        setStrengthWorkouts(data);
        setStrengthError(false);
      })
      .catch(() => {
        if (active) setStrengthError(true);
      });
    return () => {
      active = false;
    };
  }, [strengthReloadKey]);

  const handleToggleHistory = () => {
    const next = !showHistory;
    setShowHistory(next);
    focusWeek(plans, getCurrentWeekStart(), next);
  };

  const toggleWeek = (index: number) => {
    setExpandedWeeks((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const refresh = async () => {
    const [data, acts] = await Promise.all([
      getAllPlans(),
      getActivities(),
      loadCurrentGoal(),
    ]);
    setPlans(data);
    setActivities(acts);
    return data;
  };

  const handleLinkActivity = async (
    planId: string,
    sessionId: string,
    activityId: string | null
  ): Promise<SessionLinkResult> => {
    const result = await linkSessionActivity(planId, sessionId, activityId);
    if (!result.ok) return result;
    await refresh();
    return result;
  };

  const handleRetryGoal = async () => {
    if (!currentGoal) return;
    setRetrying(true);
    setRetryError("");
    const result = await retryGoal(currentGoal.id);
    setRetrying(false);
    if (!result.ok) {
      setRetryError(
        result.message ??
          (benchmarkFailed
            ? "Não consegui gerar seu teste de 3 km agora. Sua Meta está salva; tente novamente."
            : "Não consegui gerar seu Plano agora. Sua Meta e seu teste estão salvos; tente novamente."),
      );
      return;
    }
    await refresh();
  };

  const weekActivities = (plan: TrainingPlan) => {
    const start = new Date(plan.weekStart);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);

    return activities.filter((activity) => {
      if (!activity.startDate) return false;
      const date = new Date(activity.startDate);
      return date >= start && date < end;
    });
  };

  const activityCandidates = (
    plan: TrainingPlan,
    session: TrainingSession
  ) => {
    const linked = new Set(
      plan.sessions.map((s) => s.activityId).filter((id): id is string => !!id)
    );

    if (plan.kind === "benchmark" && session.type === "benchmark") {
      const createdAt = plan.createdAt ? new Date(plan.createdAt) : null;
      if (!createdAt) return [];

      return activities.filter((activity) => {
        if (linked.has(activity.id) || !activity.startDate) return false;
        const sport = activity.sportType ?? activity.type;
        if (!["Run", "TrailRun", "VirtualRun"].includes(sport)) return false;
        return (
          new Date(activity.startDate).getTime() >= createdAt.getTime()
        );
      });
    }

    const sessionDate = new Date(plan.weekStart);
    sessionDate.setDate(sessionDate.getDate() + (DAY_ORDER[session.day] ?? 0));

    return weekActivities(plan).filter((activity) => {
      if (linked.has(activity.id) || !activity.startDate) return false;
      const date = new Date(activity.startDate);
      const diffDays = Math.abs(
        Math.round(
          (dayTimestamp(date) - dayTimestamp(sessionDate)) / 86400000
        )
      );
      return diffDays <= 1;
    });
  };

  const extraActivities = (plan: TrainingPlan) => {
    const linked = new Set(
      plan.sessions.map((s) => s.activityId).filter((id): id is string => !!id)
    );
    return weekActivities(plan).filter((activity) => !linked.has(activity.id));
  };

  const resetRegenDialog = () => {
    setRegenError("");
    setRegenBenchmarkDate("");
  };

  const handleRegenerate = async () => {
    if (!benchmarkDateOptional) {
      const validationError = validateBenchmarkDateInput(
        regenBenchmarkDate,
        currentGoal?.targetDate ? currentGoal.targetDate.slice(0, 10) : "",
        formatDateInput(new Date()),
      );
      if (validationError) {
        setRegenError(validationError);
        return;
      }
    }
    setRegenError("");
    setRegenerating(true);
    const result = await regeneratePlan(
      benchmarkDateOptional ? undefined : regenBenchmarkDate,
    );
    setRegenerating(false);

    if (!result.ok) {
      setRegenError(
        result.message ??
          "Não foi possível regenerar o plano agora. Tente novamente.",
      );
      return;
    }

    if (result.regenerated === false) {
      setRegenError("Defina uma meta ativa antes de regenerar o plano.");
      return;
    }

    setRegenOpen(false);
    const data = await refresh();
    focusWeek(data, getCurrentWeekStart(), showHistory);
  };

  if (loading) {
    return (
      <div>
        <Header title="Plano de Treino" subtitle="Sua programação semanal" />
        <p className="font-geist text-sm text-on-surface-variant">
          Carregando seu plano...
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div>
        <Header title="Plano de Treino" subtitle="Sua programação semanal" />
        <PerformanceCard label="Erro ao carregar o plano">
          <div className="space-y-3">
            <p className="font-geist text-sm text-on-surface-variant">
              Não foi possível carregar seu plano de treino. Tente novamente.
            </p>
            <Button variant="outline" onClick={() => void loadPlansData()}>
              Tentar novamente
            </Button>
          </div>
        </PerformanceCard>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <Header title="Plano de Treino" subtitle="Sua programação até a meta" />
        <div className="flex flex-wrap items-center gap-2">
        {pastPlans.length > 0 && (
          <Button variant="ghost" onClick={handleToggleHistory}>
            <History size={18} />
            {showHistory
              ? "Ocultar semanas anteriores"
              : `Mostrar semanas anteriores (${pastPlans.length})`}
          </Button>
        )}
        <AlertDialog
          open={regenOpen}
          onOpenChange={(open) => {
            setRegenOpen(open);
            if (open) resetRegenDialog();
          }}
        >
          <AlertDialogTrigger asChild>
            <Button variant="outline" disabled={regenerating}>
              <RefreshCw size={18} className={regenerating ? "animate-spin" : ""} />
              {regenerating ? "Regerando..." : "Regerar plano"}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Regerar plano de treino?</AlertDialogTitle>
              <AlertDialogDescription>
                {benchmarkDateOptional
                  ? "O plano atual será preservado como histórico e um novo Plano conservador será gerado direto para a sua faixa de idade."
                  : "O plano atual será preservado como histórico e um novo ciclo aguardará o teste de 3 km no dia escolhido."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-2">
              <label
                htmlFor="regen-benchmark-date"
                className="block text-sm font-medium text-on-surface"
              >
                Dia do teste de 3 km
                {!benchmarkDateOptional && (
                  <span className="text-primary"> *</span>
                )}
              </label>
              <p className="font-geist text-xs text-on-surface-variant">
                {benchmarkDateOptional
                  ? "Como sua idade não permite o teste de 3 km, seu Plano será gerado com a base conservadora da sua faixa de idade."
                  : "O teste de 3 km é uma corrida com aquecimento, 3 km fortes e desaquecimento. Seu tempo nos 3 km define os paces do Plano. Escolha o dia em que vai fazer; o Plano será gerado depois que você concluir e enviar essa corrida."}
              </p>
              <input
                id="regen-benchmark-date"
                type="date"
                min={formatDateInput(new Date())}
                max={
                  currentGoal?.targetDate
                    ? shiftDateInput(currentGoal.targetDate.slice(0, 10), -1)
                    : undefined
                }
                value={regenBenchmarkDate}
                onChange={(e) => {
                  setRegenBenchmarkDate(e.target.value);
                  setRegenError("");
                }}
                className="w-full rounded-xl bg-surface-container-highest border-0 px-4 py-3 text-on-surface outline-none focus:ring-2 focus:ring-primary"
              />
              {regenError && (
                <p className="font-geist text-xs text-error">{regenError}</p>
              )}
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  void handleRegenerate();
                }}
                disabled={regenerating}
              >
                {regenerating ? "Regerando..." : "Regerar"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        </div>
      </div>

      {strengthError && (
        <div
          role="alert"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-error/30 bg-error-container/40 px-5 py-4"
        >
          <p className="flex items-center gap-2 font-geist text-sm text-on-error-container">
            <AlertTriangle size={16} />
            Não foi possível carregar os treinos de força. O Plano de corrida
            continua disponível; tente novamente.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setStrengthReloadKey((key) => key + 1)}
          >
            <RefreshCw size={14} /> Tentar novamente
          </Button>
        </div>
      )}

      {healthPolicy?.planAdjustment && (
        <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-5 py-4">
          <p className="flex items-center gap-2 font-sora text-sm font-semibold text-amber-800">
            <AlertTriangle size={16} /> Plano ajustado por segurança (idade)
          </p>
          <p className="mt-1 font-geist text-xs text-amber-800">
            {healthPolicy.planAdjustment.reason}
          </p>
          {healthPolicy.disclaimer && (
            <HealthDisclaimer
              text={healthPolicy.disclaimer}
              className="mt-2 text-amber-700"
            />
          )}
        </div>
      )}

      {currentPlan?.volumeAdjusted && (
        <div className="mb-6 rounded-xl border border-primary/30 bg-primary/5 px-5 py-4">
          <p className="flex items-center gap-2 font-sora text-sm font-semibold text-primary">
            <AlertTriangle size={16} /> Plano ajustado por excesso de volume
          </p>
          <p className="mt-1 font-geist text-xs text-on-surface-variant">
            {currentPlan.volumeAdjustedReason}
          </p>
          {currentPlan.volumeAdjustedAt && (
            <p className="mt-1 font-geist text-[11px] text-on-surface-variant">
              Ajustado em{" "}
              {new Date(currentPlan.volumeAdjustedAt).toLocaleDateString(
                "pt-BR",
                { day: "2-digit", month: "2-digit" }
              )}
            </p>
          )}
        </div>
      )}

      {awaitingBenchmark && (
        <div className="mb-6 rounded-xl border border-primary/30 bg-primary/5 px-5 py-4">
          <p className="flex items-center gap-2 font-sora text-sm font-semibold text-primary">
            <Sparkles size={16} /> Plano aguardando o teste de 3 km
          </p>
          <p className="mt-1 font-geist text-sm text-on-surface">
            Seu Plano será gerado depois que você concluir o teste de 3 km e enviar essa corrida.
          </p>
        </div>
      )}

      {planFailed && (
        <div className="mb-6 rounded-xl border border-error/30 bg-error-container/40 px-5 py-4">
          <p className="flex items-center gap-2 font-sora text-sm font-semibold text-error">
            <AlertTriangle size={16} /> Erro ao gerar seu Plano
          </p>
          <p className="mt-1 font-geist text-sm text-on-surface">
            Não consegui gerar seu Plano agora. Sua Meta e seu teste estão salvos; tente novamente.
          </p>
          {retryError && (
            <p className="mt-1 font-geist text-xs text-error">{retryError}</p>
          )}
          <Button
            variant="outline"
            className="mt-3"
            onClick={() => void handleRetryGoal()}
            disabled={retrying}
          >
            {retrying ? "Tentando..." : "Tentar novamente"}
          </Button>
        </div>
      )}

      {benchmarkFailed && (
        <div className="mb-6 rounded-xl border border-error/30 bg-error-container/40 px-5 py-4">
          <p className="flex items-center gap-2 font-sora text-sm font-semibold text-error">
            <AlertTriangle size={16} /> Erro ao gerar seu teste de 3 km
          </p>
          <p className="mt-1 font-geist text-sm text-on-surface">
            Não consegui gerar seu teste de 3 km agora. Sua Meta está salva; tente novamente.
          </p>
          {retryError && (
            <p className="mt-1 font-geist text-xs text-error">{retryError}</p>
          )}
          <Button
            variant="outline"
            className="mt-3"
            onClick={() => void handleRetryGoal()}
            disabled={retrying}
          >
            {retrying ? "Tentando..." : "Tentar novamente"}
          </Button>
        </div>
      )}

      {!currentPlan && !awaitingBenchmark && !planFailed && !benchmarkFailed && (
        <PerformanceCard label="Semana sem plano" className="mb-6">
          <div className="space-y-3">
            <p className="font-geist text-sm text-on-surface-variant">
              Esta semana ainda não tem plano de treino. Defina sua meta ou gere
              o plano para voltar a treinar com a programação do coach.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" onClick={() => router.push("/goal")}>
                Definir meta
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  resetRegenDialog();
                  setRegenOpen(true);
                }}
                disabled={regenerating}
              >
                <RefreshCw size={16} className={regenerating ? "animate-spin" : ""} />
                Regerar plano
              </Button>
            </div>
          </div>
        </PerformanceCard>
      )}

      <div className="space-y-3">
        {visiblePlans
          .slice(page * WEEKS_PER_PAGE, (page + 1) * WEEKS_PER_PAGE)
          .map((plan, i) => {
          const index = page * WEEKS_PER_PAGE + i;
          const isExpanded = expandedWeeks.has(index);
          const runSessions = plan.sessions.filter((s) => s.type !== "rest");
          const plannedKm = (plan.plannedWeeklyKm ?? 0) / 1000;

          const isCurrent = isCurrentWeek(plan.weekStart);
          const isFuture = !isCurrent && !isPastWeek(plan.weekStart);
          const extras = extraActivities(plan);

          return (
            <div
              key={plan.id}
              className={cn(
                "rounded-2xl bg-surface-container-low border overflow-hidden",
                isCurrent ? "border-primary" : "border-surface-container-highest"
              )}
            >
              <button
                onClick={() => toggleWeek(index)}
                className="w-full flex items-center justify-between px-5 py-4 hover:bg-surface-container-highest/50 transition-colors"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={cn(
                      "font-sora font-semibold",
                      isCurrent ? "text-primary" : "text-on-surface"
                    )}
                  >
                    {weekLabel(plan.weekStart)}
                  </span>
                  <span className="text-sm text-on-surface-variant">
                    {runSessions.length} treinos · {plannedKm.toFixed(0)}km
                  </span>
                  {plan.focus && (
                    <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                      {plan.focus}
                    </span>
                  )}
                  {plan.frozenAt && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                      <Snowflake size={12} />
                      Progressão congelada
                    </span>
                  )}
                </div>
                {isExpanded ? <ChevronUp size={20} className="text-on-surface-variant" /> : <ChevronDown size={20} className="text-on-surface-variant" />}
              </button>

              {isExpanded && (
                <div className="px-5 pb-5">
                  {plan.id === weekOnePlanId && plan.kind !== "benchmark" && (
                    <CalibrationCard onApplied={() => void loadPlansData()} />
                  )}
                  {!isFuture && plan.kind !== "benchmark" && (
                    <WeeklyReviewCard weekStart={plan.weekStart} />
                  )}
                  {plan.frozenAt && (
                    <div className="mb-4 rounded-xl border border-primary/20 bg-primary/5 p-4">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                        <Snowflake size={14} />
                        Progressão congelada
                      </p>
                      <p className="mt-1 font-geist text-xs text-on-surface-variant">
                        {plan.frozenReason ??
                          "As duas semanas seguintes foram limitadas ao volume da semana do relato por orientação do coach."}
                      </p>
                    </div>
                  )}
                  {plan.coachNotes && (
                    <div className="mb-4 rounded-xl border border-surface-container-highest bg-surface-container-highest/60 p-4">
                      {plan.coachNotes.includes("Seu histórico mostra") && (
                        <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
                          <Sparkles size={12} /> Baseado no seu histórico
                        </span>
                      )}
                      <p className="mb-1 text-xs font-semibold text-on-surface">
                        Análise do Coach
                      </p>
                      <p className="whitespace-pre-line text-xs text-on-surface-variant">
                        {plan.coachNotes}
                      </p>
                    </div>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {plan.sessions.map((session) => {
                      const followUp: ReturnSessionFollowUp | null =
                        activeReport?.status === "awaiting_follow_up" &&
                        activeReport.question &&
                        activeReport.returnSessionId === session.id
                          ? {
                              question: activeReport.question,
                              conversationId: activeReport.conversationId,
                            }
                          : null;
                      const sessionCard = (
                        <SessionCard
                          session={session}
                          planId={plan.id}
                          candidates={activityCandidates(plan, session)}
                          followUp={followUp}
                          onLink={(activityId) =>
                            handleLinkActivity(plan.id, session.id, activityId)
                          }
                          onUnlink={() =>
                            handleLinkActivity(plan.id, session.id, null)
                          }
                          onUpdated={refresh}
                        />
                      );
                      const workout = strengthByDate.get(
                        sessionDateInput(plan.weekStart, session)
                      );

                      if (!workout) {
                        return (
                          <Fragment key={session.id}>{sessionCard}</Fragment>
                        );
                      }

                      return (
                        <div key={session.id} className="space-y-3">
                          {sessionCard}
                          <DayStrengthWorkout
                            workout={workout}
                            onOpen={() =>
                              router.push(`/strength-workouts/${workout.id}`)
                            }
                          />
                        </div>
                      );
                    })}
                  </div>

                  {extras.length > 0 && (
                    <div className="mt-4">
                      <p className="mb-2 text-xs font-semibold text-on-surface">
                        Atividades extras (sem treino vinculado)
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {extras.map((activity) => (
                          <span
                            key={activity.id}
                            className="rounded-full bg-surface-container-highest px-3 py-1 text-xs text-on-surface-variant"
                          >
                            {activity.name} ·{" "}
                            {(activity.distance / 1000).toFixed(1)}km
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {visiblePlans.length > WEEKS_PER_PAGE && (
        <div className="flex items-center justify-center gap-4 pt-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
          >
            <ChevronLeft size={16} /> Anterior
          </Button>
          <span className="text-sm text-on-surface-variant">
            Semanas {page * WEEKS_PER_PAGE + 1}–
            {Math.min((page + 1) * WEEKS_PER_PAGE, visiblePlans.length)} de{" "}
            {visiblePlans.length}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            disabled={page >= totalPages - 1}
          >
            Próxima <ChevronRight size={16} />
          </Button>
        </div>
      )}
    </div>
  );
}
