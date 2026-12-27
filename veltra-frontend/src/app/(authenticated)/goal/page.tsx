"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Header } from "@/components/header";
import { PerformanceCard } from "@/components/ui/performance-card";
import { DataDisplay } from "@/components/ui/data-display";
import { Button } from "@/components/ui/button";
import {
  assessGoal,
  getGoals,
  findCurrentGoal,
  createGoal,
  updateGoal,
  deleteGoal,
} from "@/lib/api/goals";
import { getHealthPolicy } from "@/lib/api/health";
import { getTrainingPattern } from "@/lib/api/training";
import { AlertTriangle, CheckCircle2, Circle, ChevronRight, ChevronLeft, Pencil, Trash2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  formatDateInput,
  formatNumber,
  parseDateInput,
  shiftDateInput,
  validateBenchmarkDateInput,
} from "@/lib/format";
import type {
  AssessmentChoice,
  Goal,
  GoalAssessment,
  GoalSavePayload,
  HealthPolicy,
  TrainingPattern,
} from "@/lib/api/types";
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

const ALL_DAYS = [
  { short: "Seg", full: "Segunda" },
  { short: "Ter", full: "Terça" },
  { short: "Qua", full: "Quarta" },
  { short: "Qui", full: "Quinta" },
  { short: "Sex", full: "Sexta" },
  { short: "Sáb", full: "Sábado" },
  { short: "Dom", full: "Domingo" },
];

const DISTANCE_OPTIONS = [
  { label: "5km", value: 5000 },
  { label: "10km", value: 10000 },
  { label: "Meia Maratona", value: 21097 },
  { label: "Maratona", value: 42195 },
  { label: "Custom", value: 0 },
];

const DEFAULT_RUN_DAYS = ["Seg", "Ter", "Qui", "Sex", "Sáb"];

function formatDuration(hours: string, minutes: string): string {
  const h = Number(hours) || 0;
  const m = Number(minutes) || 0;
  if (!h) return `${m}min`;
  return m ? `${h}h ${m}min` : `${h}h`;
}

function formatRaceTime(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function formatPace(secondsPerKm: number | undefined): string {
  if (!secondsPerKm || !Number.isFinite(secondsPerKm) || secondsPerKm <= 0) {
    return "-";
  }
  const total = Math.round(secondsPerKm);
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return `${min}:${sec.toString().padStart(2, "0")}`;
}

function normalizeClockField(value: string, max: number): string {
  if (value === "") return value;
  const n = Math.min(max, Math.max(0, Math.floor(Number(value) || 0)));
  return String(n);
}

const LEVEL_LABELS: Record<string, string> = {
  beginner: "Iniciante",
  novice: "Novice",
  intermediate: "Intermediário",
  advanced: "Avançado",
};

const EFFORT_SOURCE_LABELS: Record<string, string> = {
  laps: "voltas",
  activity: "corrida inteira",
  benchmark: "Teste de 3 km verificado",
};

function StepIndicator({ step }: { step: number }) {
  const labels = ["Meta", "Preferências", "Perfil", "Avaliação"];
  return (
    <div className="flex items-center gap-2 mb-6 flex-wrap">
      {[1, 2, 3, 4].map((s) => (
        <div key={s} className="flex items-center gap-2">
          <div
            className={cn(
              "w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold",
              s <= step
                ? "bg-primary text-on-primary"
                : "bg-surface-container-highest text-on-surface-variant"
            )}
          >
            {s}
          </div>
          <span className={cn("text-sm", s <= step ? "text-on-surface font-medium" : "text-on-surface-variant")}>
            {labels[s - 1]}
          </span>
          {s < 4 && <ChevronRight size={16} className="text-on-surface-variant" />}
        </div>
      ))}
    </div>
  );
}

function GoalForm({ goal, onComplete }: { goal?: Goal; onComplete: () => void }) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [assessing, setAssessing] = useState(false);
  const [assessment, setAssessment] = useState<GoalAssessment | null>(null);
  const [assessmentError, setAssessmentError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [formError, setFormError] = useState("");
  const [choices, setChoices] = useState<Record<string, AssessmentChoice>>({});

  const [title, setTitle] = useState(goal?.title ?? "");
  const [distanceOption, setDistanceOption] = useState<number | null>(() => {
    if (!goal) return null;
    return DISTANCE_OPTIONS.some((opt) => opt.value === goal.targetDistance && opt.value !== 0)
      ? goal.targetDistance
      : 0;
  });
  const [customDistance, setCustomDistance] = useState(() => {
    if (!goal) return "";
    const known = DISTANCE_OPTIONS.some((opt) => opt.value === goal.targetDistance && opt.value !== 0);
    return known ? "" : String(goal.targetDistance / 1000);
  });
  const [targetDate, setTargetDate] = useState(() => (goal ? goal.targetDate.slice(0, 10) : ""));
  const [cycleStart, setCycleStart] = useState(() =>
    goal?.startDate ? goal.startDate.slice(0, 10) : ""
  );
  const [discipline, setDiscipline] = useState(goal?.discipline ?? "");

  const [targetHours, setTargetHours] = useState(() =>
    goal?.targetTime ? String(Math.floor(goal.targetTime / 3600)) : ""
  );
  const [targetMin, setTargetMin] = useState(() =>
    goal?.targetTime ? String(Math.floor((goal.targetTime % 3600) / 60)) : ""
  );
  const [targetSec, setTargetSec] = useState(() =>
    goal?.targetTime ? String(goal.targetTime % 60) : ""
  );

  const [runDays, setRunDays] = useState<string[]>(
    goal?.runDays?.length ? goal.runDays : DEFAULT_RUN_DAYS
  );
  const [longRunDay, setLongRunDay] = useState(goal?.longRunDay ?? "Sáb");
  const [pattern, setPattern] = useState<TrainingPattern | null>(null);
  const [agePolicy, setAgePolicy] = useState<HealthPolicy | null>(null);
  const [ageAck, setAgeAck] = useState(false);

  useEffect(() => {
    let active = true;
    getTrainingPattern().then((data) => {
      if (active) setPattern(data);
    });
    return () => {
      active = false;
    };
  }, []);

  const applyPattern = () => {
    if (!pattern?.preferredRunDays?.length) return;
    setRunDays(pattern.preferredRunDays);
    const suggestedLong =
      pattern.preferredLongRunDay && pattern.preferredRunDays.includes(pattern.preferredLongRunDay)
        ? pattern.preferredLongRunDay
        : pattern.preferredRunDays[pattern.preferredRunDays.length - 1];
    setLongRunDay(suggestedLong);
  };

  const [benchmarkDate, setBenchmarkDate] = useState(() =>
    goal?.benchmarkDate ? goal.benchmarkDate.slice(0, 10) : ""
  );
  const [longestKm, setLongestKm] = useState(() =>
    goal?.longestRunDistance ? String(goal.longestRunDistance / 1000) : ""
  );
  const [longestHours, setLongestHours] = useState(() =>
    goal?.longestRunTime ? String(Math.floor(goal.longestRunTime / 3600)) : ""
  );
  const [longestMin, setLongestMin] = useState(() =>
    goal?.longestRunTime ? String(Math.floor((goal.longestRunTime % 3600) / 60)) : ""
  );

  const targetDistance = distanceOption === 0 ? Number(customDistance) * 1000 : (distanceOption || 0);

  useEffect(() => {
    setAgeAck(false);

    if ((step !== 3 && step !== 4) || !targetDistance) {
      setAgePolicy(null);
      return;
    }

    let active = true;
    getHealthPolicy(targetDistance / 1000).then((data) => {
      if (active) setAgePolicy(data);
    });

    return () => {
      active = false;
    };
  }, [step, targetDistance]);

  const ageAssessment = agePolicy?.assessment ?? null;
  const ageBlocked = !!ageAssessment && !ageAssessment.allowed && !ageAck;
  const longestRunDistance = longestKm ? Number(longestKm) * 1000 : undefined;
  const longestRunTime =
    longestHours || longestMin
      ? (Number(longestHours) || 0) * 3600 + (Number(longestMin) || 0) * 60
      : undefined;
  const targetTime =
    targetHours || targetMin || targetSec
      ? (Number(targetHours) || 0) * 3600 +
        (Number(targetMin) || 0) * 60 +
        (Number(targetSec) || 0)
      : undefined;
  const targetTimePace =
    targetTime && targetDistance ? targetTime / (targetDistance / 1000) : undefined;

  const toggleDay = (short: string) => {
    setRunDays((prev) =>
      prev.includes(short) ? prev.filter((d) => d !== short) : [...prev, short]
    );
  };

  const benchmarkDateOptional =
    agePolicy?.age !== null &&
    agePolicy?.age !== undefined &&
    agePolicy.age < 12;

  const buildGoalData = (): GoalSavePayload => ({
    title,
    targetDistance,
    targetDate: new Date(`${targetDate}T12:00:00`).toISOString(),
    startDate: cycleStart
      ? new Date(`${cycleStart}T12:00:00`).toISOString()
      : null,
    discipline: discipline || title,
    ...(benchmarkDateOptional
      ? {}
      : { benchmarkDate: benchmarkDate || undefined }),
    targetTime: targetTime ?? null,
    longestRunDistance,
    longestRunTime,
    runDays,
    longRunDay,
    daysPerWeek: runDays.length,
  });

  const validateBenchmarkForm = () => {
    if (benchmarkDateOptional) return "";
    if (
      goal?.status === "pending_benchmark" &&
      goal.benchmarkDate &&
      benchmarkDate === goal.benchmarkDate.slice(0, 10)
    ) {
      return "";
    }
    return validateBenchmarkDateInput(
      benchmarkDate,
      targetDate,
      formatDateInput(new Date()),
    );
  };

  const handleRequestAssessment = async () => {
    if (!title || !targetDistance || !targetDate) return;
    const validationError = validateBenchmarkForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }
    setFormError("");
    setStep(4);
    setAssessing(true);
    setAssessmentError("");
    setSaveError("");
    setAssessment(null);
    setChoices({});

    const result = await assessGoal({
      ...buildGoalData(),
      ...(goal ? { goalId: goal.id } : {}),
    });

    if (result.ok && result.assessment) {
      setAssessment(result.assessment);
      setChoices(
        Object.fromEntries(
          result.assessment.inconsistencies.map((item) => [
            item.code,
            "conservative" as AssessmentChoice,
          ]),
        ),
      );
    } else {
      setAssessmentError(
        result.message ??
          "Não foi possível gerar a Avaliação do coach agora. Tente novamente.",
      );
    }
    setAssessing(false);
  };

  const handleSave = async () => {
    if (!title || !targetDistance || !targetDate) return;
    const validationError = validateBenchmarkForm();
    if (validationError) {
      setFormError(validationError);
      setSaveError(validationError);
      return;
    }
    setFormError("");
    setSaveError("");
    setLoading(true);

    const assessmentChoices = assessment
      ? assessment.inconsistencies.map((item) => ({
          code: item.code,
          choice: choices[item.code] ?? ("conservative" as AssessmentChoice),
        }))
      : [];
    const data: GoalSavePayload = {
      ...buildGoalData(),
      assessmentChoices,
    };

    try {
      if (goal) {
        const result = await updateGoal(goal.id, data);
        if (!result.ok) {
          setSaveError(
            result.message ??
              "Não foi possível atualizar sua Meta agora. Tente novamente.",
          );
          return;
        }
        onComplete();
      } else {
        const result = await createGoal(data);
        if (!result.ok) {
          setSaveError(
            result.message ??
              "Não foi possível criar sua Meta agora. Tente novamente.",
          );
          return;
        }
        onComplete();
        router.push("/training-plan");
      }
    } catch (err: unknown) {
      console.error("Erro ao salvar meta:", err);
      setSaveError("Não foi possível salvar sua Meta agora. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  const minDate = new Date();
  minDate.setDate(minDate.getDate() + 14);
  const minDateStr = minDate.toISOString().split("T")[0];
  const todayStr = formatDateInput(new Date());
  const maxBenchmarkDate = targetDate ? shiftDateInput(targetDate, -1) : "";

  return (
    <div>
      <StepIndicator step={step} />

      {step === 1 && (
        <div className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-on-surface mb-1.5">Título da meta</label>
            <input
              type="text"
              placeholder="Ex: Maratona de São Paulo"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl bg-surface-container-highest border-0 px-4 py-3 text-on-surface placeholder:text-on-surface-variant outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-on-surface mb-1.5">Distância alvo</label>
            <div className="grid grid-cols-5 gap-2">
              {DISTANCE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDistanceOption(opt.value)}
                  className={cn(
                    "rounded-xl border-2 px-3 py-2 text-sm font-medium transition-colors",
                    distanceOption === opt.value
                      ? "border-primary bg-primary text-on-primary"
                      : "border-surface-container-highest bg-surface-container-highest text-on-surface hover:border-primary"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {distanceOption === 0 && (
              <div className="mt-3">
                <label className="block text-sm font-medium text-on-surface mb-1.5">Distância em km</label>
                <input
                  type="number"
                  min="1"
                  placeholder="Ex: 15"
                  value={customDistance}
                  onChange={(e) => setCustomDistance(e.target.value)}
                  className="w-full rounded-xl bg-surface-container-highest border-0 px-4 py-3 text-on-surface placeholder:text-on-surface-variant outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-on-surface mb-1.5">Data alvo</label>
            <input
              type="date"
              min={minDateStr}
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full rounded-xl bg-surface-container-highest border-0 px-4 py-3 text-on-surface outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-on-surface mb-1.5">
              Início do ciclo (opcional)
            </label>
            <p className="text-xs text-on-surface-variant mb-3">
              Quando você quer começar o plano? Deixe vazio para começar já. O plano
              começa na semana da data escolhida e analisa os treinos que você já fez
              para vinculá-los automaticamente.
            </p>
            <input
              type="date"
              min={todayStr}
              max={targetDate || undefined}
              value={cycleStart}
              onChange={(e) => setCycleStart(e.target.value)}
              className="w-full rounded-xl bg-surface-container-highest border-0 px-4 py-3 text-on-surface outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-on-surface mb-1.5">
              Tempo alvo na prova (opcional)
            </label>
            <p className="text-xs text-on-surface-variant mb-3">
              Informe o tempo que você quer fazer. O coach valida contra seu teste de 3 km
              e seu histórico antes de montar o plano.
            </p>
            <div className="flex gap-3 items-center">
              <div className="flex-1">
                <label className="block text-xs text-on-surface-variant mb-1">Horas</label>
                <input
                  type="number"
                  min="0"
                  max="24"
                  placeholder="1"
                  value={targetHours}
                  onChange={(e) => setTargetHours(e.target.value)}
                  onBlur={() => setTargetHours((v) => normalizeClockField(v, 24))}
                  className="w-full rounded-xl bg-surface-container-highest border-0 px-4 py-3 text-on-surface placeholder:text-on-surface-variant outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <span className="text-lg font-medium text-on-surface mt-6">:</span>
              <div className="flex-1">
                <label className="block text-xs text-on-surface-variant mb-1">Minutos</label>
                <input
                  type="number"
                  min="0"
                  max="59"
                  placeholder="45"
                  value={targetMin}
                  onChange={(e) => setTargetMin(e.target.value)}
                  onBlur={() => setTargetMin((v) => normalizeClockField(v, 59))}
                  className="w-full rounded-xl bg-surface-container-highest border-0 px-4 py-3 text-on-surface placeholder:text-on-surface-variant outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <span className="text-lg font-medium text-on-surface mt-6">:</span>
              <div className="flex-1">
                <label className="block text-xs text-on-surface-variant mb-1">Segundos</label>
                <input
                  type="number"
                  min="0"
                  max="59"
                  placeholder="00"
                  value={targetSec}
                  onChange={(e) => setTargetSec(e.target.value)}
                  onBlur={() =>
                    setTargetSec((v) =>
                      v === "" ? v : normalizeClockField(v, 59).padStart(2, "0")
                    )
                  }
                  className="w-full rounded-xl bg-surface-container-highest border-0 px-4 py-3 text-on-surface placeholder:text-on-surface-variant outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>
            {targetTimePace && (
              <p className="mt-2 text-xs text-on-surface-variant">
                Pace alvo: <span className="font-medium text-on-surface">{formatPace(targetTimePace)}/km</span>
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-on-surface mb-1.5">Disciplina (opcional)</label>
            <input
              type="text"
              placeholder="Ex: Corrida de rua, Trilha"
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value)}
              className="w-full rounded-xl bg-surface-container-highest border-0 px-4 py-3 text-on-surface placeholder:text-on-surface-variant outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="flex justify-end">
            <Button
              variant="primary"
              onClick={() => setStep(2)}
              disabled={!title || !targetDistance || !targetDate}
            >
              Próximo <ChevronRight size={18} />
            </Button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5">
          {pattern?.hasData && (
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2">
                  <Sparkles size={18} className="mt-0.5 shrink-0 text-primary" />
                  <div>
                    <p className="text-sm font-medium text-on-surface">
                      Encontramos seu padrão de treino
                    </p>
                    <p className="mt-1 text-xs text-on-surface-variant">
                      Você costuma correr {pattern.runsPerWeek}x por semana
                      {pattern.preferredQualityDays.length > 0 &&
                        `, com qualidade em ${pattern.preferredQualityDays.join(" e ")}`}
                      {pattern.preferredLongRunDay &&
                        ` e longão no ${pattern.preferredLongRunDay}`}
                      . Seus próximos treinos podem seguir essa rotina.
                    </p>
                  </div>
                </div>
                <Button variant="ghost" onClick={applyPattern}>
                  Usar meus dias
                </Button>
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-on-surface mb-1.5">Quais dias você corre?</label>
            <div className="flex flex-wrap gap-2">
              {ALL_DAYS.map((day) => {
                const selected = runDays.includes(day.short);
                return (
                  <button
                    key={day.short}
                    type="button"
                    onClick={() => toggleDay(day.short)}
                    className={cn(
                      "rounded-xl border-2 px-4 py-2 text-sm font-medium transition-colors",
                      selected
                        ? "border-primary bg-primary text-on-primary"
                        : "border-surface-container-highest bg-surface-container-highest text-on-surface-variant hover:border-primary"
                    )}
                  >
                    {day.full}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-on-surface mb-1.5">Dia do longão</label>
            <div className="flex flex-wrap gap-2">
              {runDays.map((short) => {
                const day = ALL_DAYS.find((d) => d.short === short);
                if (!day) return null;
                return (
                  <button
                    key={short}
                    type="button"
                    onClick={() => setLongRunDay(short)}
                    className={cn(
                      "rounded-xl border-2 px-4 py-2 text-sm font-medium transition-colors",
                      longRunDay === short
                        ? "border-primary bg-primary text-on-primary"
                        : "border-surface-container-highest bg-surface-container-highest text-on-surface-variant hover:border-primary"
                    )}
                  >
                    {day.full}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-between">
            <Button variant="ghost" onClick={() => setStep(1)}>
              <ChevronLeft size={18} /> Voltar
            </Button>
            <Button variant="primary" onClick={() => setStep(3)}>
              Próximo <ChevronRight size={18} />
            </Button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-on-surface mb-1.5">
              Dia do teste de 3 km
              {!benchmarkDateOptional && (
                <span className="text-primary"> *</span>
              )}
            </label>
            <p className="text-xs text-on-surface-variant mb-3">
              {benchmarkDateOptional
                ? "Como sua idade não permite o teste de 3 km, seu Plano será gerado com a base conservadora da sua faixa de idade."
                : "O teste de 3 km é uma corrida com aquecimento, 3 km fortes e desaquecimento. Seu tempo nos 3 km define os paces do Plano. Escolha o dia em que vai fazer; o Plano será gerado depois que você concluir e enviar essa corrida."}
            </p>
            <input
              type="date"
              min={todayStr}
              max={maxBenchmarkDate || undefined}
              value={benchmarkDate}
              onChange={(e) => {
                setBenchmarkDate(e.target.value);
                setFormError("");
              }}
              className="w-full rounded-xl bg-surface-container-highest border-0 px-4 py-3 text-on-surface outline-none focus:ring-2 focus:ring-primary"
            />
            {formError && (
              <p className="mt-2 text-xs text-error">{formError}</p>
            )}
          </div>

          <div className="border-t border-surface-container-highest pt-5">
            <p className="text-sm font-medium text-on-surface mb-3">Histórico (opcional)</p>
            <p className="text-xs text-on-surface-variant mb-3">
              Preencha para o Coach entender melhor seu nível.
            </p>

            <div className="flex gap-3">
              <div className="flex-1">
                <label className="block text-xs text-on-surface-variant mb-1">Maior distância (km)</label>
                <input
                  type="number"
                  min="1"
                  placeholder="Ex: 15"
                  value={longestKm}
                  onChange={(e) => setLongestKm(e.target.value)}
                  className="w-full rounded-xl bg-surface-container-highest border-0 px-4 py-3 text-on-surface placeholder:text-on-surface-variant outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div className="flex-1">
                <label className="block text-xs text-on-surface-variant mb-1">Horas (h)</label>
                <input
                  type="number"
                  min="0"
                  max="24"
                  placeholder="1"
                  value={longestHours}
                  onChange={(e) => setLongestHours(e.target.value)}
                  className="w-full rounded-xl bg-surface-container-highest border-0 px-4 py-3 text-on-surface placeholder:text-on-surface-variant outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div className="flex-1">
                <label className="block text-xs text-on-surface-variant mb-1">Minutos (min)</label>
                <input
                  type="number"
                  min="0"
                  max="59"
                  placeholder="35"
                  value={longestMin}
                  onChange={(e) => setLongestMin(e.target.value)}
                  onBlur={() =>
                    setLongestMin((v) => {
                      if (v === "") return v;
                      const n = Math.min(59, Math.max(0, Math.floor(Number(v) || 0)));
                      return String(n);
                    })
                  }
                  className="w-full rounded-xl bg-surface-container-highest border-0 px-4 py-3 text-on-surface placeholder:text-on-surface-variant outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>
          </div>

          {ageAssessment &&
            (!ageAssessment.allowed ||
              ageAssessment.requiresMedicalClearance) && (
              <div
                className={cn(
                  "rounded-xl border px-4 py-3",
                  ageAssessment.allowed
                    ? "border-amber-300 bg-amber-50"
                    : "border-red-300 bg-red-50",
                )}
              >
                <p className="flex items-center gap-2 font-sora text-sm font-semibold text-on-surface">
                  <AlertTriangle
                    size={16}
                    className={ageAssessment.allowed ? "text-amber-600" : "text-red-600"}
                  />
                  {ageAssessment.allowed
                    ? "Liberação médica recomendada"
                    : "Distância não recomendada para a sua idade"}
                </p>
                {ageAssessment.message && (
                  <p className="mt-1 font-geist text-xs text-on-surface-variant">
                    {ageAssessment.message}
                  </p>
                )}
                {!ageAssessment.allowed && (
                  <label className="mt-3 flex items-start gap-2 font-geist text-xs text-on-surface">
                    <input
                      type="checkbox"
                      checked={ageAck}
                      onChange={(event) => setAgeAck(event.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[var(--color-primary)]"
                    />
                    Estou ciente dos riscos e assumo a responsabilidade por seguir
                    com essa meta, idealmente com acompanhamento profissional.
                  </label>
                )}
              </div>
            )}

          <div className="bg-surface-container-highest rounded-xl p-4">
            <p className="text-sm font-medium text-on-surface mb-2">Resumo</p>
            <ul className="text-sm text-on-surface-variant space-y-1">
              <li>Meta: {title || "(sem título)"}</li>
              <li>Distância: {targetDistance / 1000}km</li>
              {targetTime && (
                <li>
                  Tempo alvo: {formatRaceTime(targetTime)}
                  {targetTimePace ? ` (${formatPace(targetTimePace)}/km)` : ""}
                </li>
              )}
              <li>Data: {targetDate ? new Date(targetDate).toLocaleDateString("pt-BR") : "-"}</li>
              <li>
                Início do ciclo:{" "}
                {cycleStart
                  ? new Date(`${cycleStart}T12:00:00`).toLocaleDateString("pt-BR")
                  : "imediato"}
              </li>
              <li>Dias de treino: {runDays.length}x por semana</li>
              <li>Longão: {ALL_DAYS.find((d) => d.short === longRunDay)?.full}</li>
              {!benchmarkDateOptional && (
                <li>
                  Teste de 3 km:{" "}
                  {benchmarkDate
                    ? new Date(`${benchmarkDate}T12:00:00`).toLocaleDateString("pt-BR")
                    : "-"}
                </li>
              )}
              {longestKm && (
                <li>
                  Maior distância: {longestKm}km
                  {longestRunTime ? ` em ${formatDuration(longestHours, longestMin)}` : ""}
                </li>
              )}
              {benchmarkDateOptional ? (
                <li>
                  Como sua idade não permite o teste de 3 km, seu Plano
                  será gerado com a base conservadora da sua faixa de idade.
                </li>
              ) : (
                <li>O teste de 3 km será criado antes do Plano</li>
              )}
            </ul>
          </div>

          <div className="flex justify-between">
            <Button variant="ghost" onClick={() => setStep(2)}>
              <ChevronLeft size={18} /> Voltar
            </Button>
            <Button
              variant="primary"
              onClick={handleRequestAssessment}
              loading={assessing}
              disabled={ageBlocked || assessing}
            >
              {assessing ? "Avaliando..." : "Avaliar Meta"}
            </Button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-5">
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
            <div className="flex items-center gap-2">
              <Sparkles size={18} className="text-primary shrink-0" />
              <p className="font-sora text-sm font-semibold text-on-surface">
                Avaliação do coach
              </p>
            </div>
            {assessing && (
              <p className="mt-2 text-sm text-on-surface-variant">
                Analisando sua Meta com seus dados recentes...
              </p>
            )}
            {!assessing && assessmentError && (
              <div className="mt-2 space-y-2">
                <p className="text-sm text-error">{assessmentError}</p>
                <Button variant="ghost" onClick={handleRequestAssessment}>
                  Tentar novamente
                </Button>
              </div>
            )}
            {!assessing && assessment && (
              <div className="mt-2 space-y-3">
                <p className="text-sm text-on-surface whitespace-pre-line">
                  {assessment.summary}
                </p>
                {!assessment.coachAvailable && (
                  <div className="rounded-lg border border-outline-variant bg-surface-container-high p-3">
                    <p className="text-xs text-on-surface">
                      {benchmarkDateOptional
                        ? "O coach está indisponível agora. As verificações de segurança foram aplicadas e você pode salvar normalmente. Como sua idade não permite o teste de 3 km, o Plano conservador será gerado direto."
                        : "O coach está indisponível agora. As verificações de segurança foram aplicadas e você pode salvar normalmente. O Plano só será gerado depois do teste de 3 km."}
                    </p>
                    <div className="mt-2">
                      <Button variant="ghost" onClick={handleRequestAssessment}>
                        Tentar novamente
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {!assessing && assessment && (
            <>
              <div className="rounded-xl bg-surface-container-highest p-4 space-y-3">
                <p className="text-sm font-medium text-on-surface">
                  Evidências consideradas
                </p>
                <ul className="text-sm text-on-surface-variant space-y-1">
                  <li>
                    Nível:{" "}
                    {LEVEL_LABELS[assessment.evidence.level] ??
                      assessment.evidence.level}
                  </li>
                  {assessment.evidence.weeksToGoal !== null && (
                    <li>
                      Semanas até a meta: {assessment.evidence.weeksToGoal}
                    </li>
                  )}
                  {assessment.evidence.recentForm && (
                    <li>
                      {assessment.evidence.recentForm.hasData
                        ? `Últimas 3 semanas: ${formatNumber(assessment.evidence.recentForm.weeklyKm, 1)} km/semana, ${assessment.evidence.recentForm.runs} corridas, longão de ${formatNumber(assessment.evidence.recentForm.longestKm, 1)} km (${formatNumber(assessment.evidence.recentForm.runsPerWeek, 1)}x por semana).`
                        : "Sem corridas suficientes nas últimas 3 semanas."}
                    </li>
                  )}
                  {assessment.evidence.declaredBenchmark && (
                    <li>
                      Teste de 3 km declarado:{" "}
                      {formatRaceTime(
                        assessment.evidence.declaredBenchmark.timeSeconds,
                      )}
                    </li>
                  )}
                  {assessment.evidence.verifiedBenchmark && (
                    <li>
                      Teste de 3 km verificado:{" "}
                      {formatRaceTime(
                        assessment.evidence.verifiedBenchmark.timeSeconds,
                      )}{" "}
                      em{" "}
                      {new Date(
                        assessment.evidence.verifiedBenchmark.verifiedAt,
                      ).toLocaleDateString("pt-BR")}
                    </li>
                  )}
                  {assessment.evidence.declaredLongestRun && (
                    <li>
                      Maior corrida declarada:{" "}
                      {formatNumber(
                        assessment.evidence.declaredLongestRun.distanceKm,
                        1,
                      )}{" "}
                      km
                      {assessment.evidence.declaredLongestRun.timeSeconds
                        ? ` em ${formatRaceTime(assessment.evidence.declaredLongestRun.timeSeconds)}`
                        : ""}
                    </li>
                  )}
                  {assessment.evidence.demonstratedLongestRun && (
                    <li>
                      Maior corrida demonstrada (90 dias):{" "}
                      {formatNumber(
                        assessment.evidence.demonstratedLongestRun.distanceKm,
                        1,
                      )}{" "}
                      km
                      {assessment.evidence.demonstratedLongestRun.timeSeconds
                        ? ` em ${formatRaceTime(assessment.evidence.demonstratedLongestRun.timeSeconds)}`
                        : ""}
                    </li>
                  )}
                </ul>

                {assessment.evidence.recentBestEfforts.length > 0 ? (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-on-surface-variant">
                      Melhores tempos recentes
                    </p>
                    <ul className="text-sm text-on-surface-variant space-y-1">
                      {assessment.evidence.recentBestEfforts.map(
                        (effort, index) => (
                          <li
                            key={`${effort.distanceKm}-${effort.source}-${index}`}
                          >
                            {effort.distanceKm} km ·{" "}
                            {formatRaceTime(effort.timeSeconds)} ·{" "}
                            {formatPace(effort.paceSecondsPerKm)}/km ·{" "}
                            {EFFORT_SOURCE_LABELS[effort.source] ??
                              effort.source}
                          </li>
                        ),
                      )}
                    </ul>
                  </div>
                ) : (
                  <p className="text-xs text-on-surface-variant">
                    Sem Melhores tempos recentes nos últimos 90 dias.
                  </p>
                )}
              </div>

              <div className="space-y-3">
                <p className="text-sm font-medium text-on-surface">
                  Inconsistências
                </p>
                {assessment.inconsistencies.length === 0 ? (
                  <p className="text-sm text-on-surface-variant">
                    Nenhuma inconsistência encontrada.
                  </p>
                ) : (
                  assessment.inconsistencies.map((item) => {
                    const selected = choices[item.code] ?? "conservative";
                    return (
                      <div
                        key={item.code}
                        className="rounded-xl border border-surface-container-highest bg-surface-container-highest p-4"
                      >
                        <p className="text-sm text-on-surface">
                          {item.message}
                        </p>
                        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <button
                            type="button"
                            onClick={() =>
                              setChoices((prev) => ({
                                ...prev,
                                [item.code]: "conservative",
                              }))
                            }
                            className={cn(
                              "rounded-xl border-2 px-3 py-2 text-sm font-medium transition-colors",
                              selected === "conservative"
                                ? "border-primary bg-primary text-on-primary"
                                : "border-surface-container-highest bg-surface-container-low text-on-surface hover:border-primary",
                            )}
                          >
                            usar o valor conservador
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setChoices((prev) => ({
                                ...prev,
                                [item.code]: "keep",
                              }))
                            }
                            className={cn(
                              "rounded-xl border-2 px-3 py-2 text-sm font-medium transition-colors",
                              selected === "keep"
                                ? "border-primary bg-primary text-on-primary"
                                : "border-surface-container-highest bg-surface-container-low text-on-surface hover:border-primary",
                            )}
                          >
                            manter meu valor
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}

          {saveError && (
            <p className="rounded-xl bg-error-container/60 px-3 py-2 font-geist text-sm text-on-error-container">
              {saveError}
            </p>
          )}

          <div className="flex justify-between">
            <Button
              variant="ghost"
              onClick={() => {
                setSaveError("");
                setStep(3);
              }}
              disabled={loading || assessing}
            >
              <ChevronLeft size={18} /> Voltar
            </Button>
            <Button
              variant="primary"
              onClick={handleSave}
              loading={loading}
              disabled={ageBlocked || assessing}
            >
              {loading
                ? "Salvando..."
                : goal
                  ? "Salvar Alterações"
                  : "Salvar Meta"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function GoalDisplay({
  goal,
  onEdit,
  onDeleted,
}: {
  goal: Goal;
  onEdit: () => void;
  onDeleted: () => void;
}) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [agePolicy, setAgePolicy] = useState<{
    distance: number;
    age: number | null;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const distance = goal.targetDistance;
    getHealthPolicy(distance / 1000).then((data) => {
      if (active) setAgePolicy({ distance, age: data?.age ?? null });
    });
    return () => {
      active = false;
    };
  }, [goal.targetDistance]);

  const currentAge =
    agePolicy && agePolicy.distance === goal.targetDistance
      ? agePolicy.age
      : null;
  const showMinorConservativeNotice =
    currentAge !== null &&
    currentAge < 12 &&
    goal.benchmarkBeforePlan === true &&
    goal.status === "active";

  const progressPct = Math.min(
    100,
    Math.round((goal.currentProgress / goal.targetDistance) * 100)
  );

  const circumference = 2 * Math.PI * 80;
  const offset = circumference - (progressPct / 100) * circumference;

  const handleDelete = async () => {
    setDeleting(true);
    const ok = await deleteGoal(goal.id);
    setDeleting(false);
    if (ok) {
      setDeleteOpen(false);
      onDeleted();
    } else {
      alert("Erro ao excluir meta. Verifique se o servidor está rodando.");
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <Header title="Minha Meta" subtitle={goal.title} />
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={onEdit}>
            <Pencil size={18} /> Editar
          </Button>
          <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <AlertDialogTrigger asChild>
              <Button variant="outline">
                <Trash2 size={18} /> Excluir
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir meta?</AlertDialogTitle>
                <AlertDialogDescription>
                  Esta ação não pode ser desfeita. A meta "{goal.title}" e seu plano de
                  treino associado serão removidos.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(e) => {
                    e.preventDefault();
                    handleDelete();
                  }}
                  disabled={deleting}
                >
                  {deleting ? "Excluindo..." : "Excluir"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button variant="primary" onClick={() => router.push("/training-plan")}>
            Ver Plano de Treino <ChevronRight size={18} />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PerformanceCard label="Progresso">
          <div className="flex flex-col items-center py-6">
            <div className="relative flex items-center justify-center mb-4">
              <svg width="200" height="200" className="-rotate-90">
                <circle cx="100" cy="100" r="80" fill="none" stroke="#e0e3e5" strokeWidth="12" />
                <circle
                  cx="100" cy="100" r="80"
                  fill="none" stroke="#bb3619" strokeWidth="12"
                  strokeDasharray={circumference}
                  strokeDashoffset={offset}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="font-sora text-3xl font-bold text-on-surface">{progressPct}%</span>
                <span className="text-xs text-on-surface-variant">completo</span>
              </div>
            </div>
            <div className="flex gap-8 text-center">
              <div>
                <DataDisplay value={`${(goal.currentProgress / 1000).toFixed(1)}`} unit="km" size="sm" />
                <p className="text-xs text-on-surface-variant mt-1">Atual</p>
              </div>
              <div>
                <DataDisplay value={`${(goal.targetDistance / 1000).toFixed(0)}`} unit="km" size="sm" />
                <p className="text-xs text-on-surface-variant mt-1">Meta</p>
              </div>
            </div>
          </div>
        </PerformanceCard>

        <PerformanceCard label="Detalhes da Meta">
          <img src="/images/illustration-goal.svg" alt="Meta" className="h-20 w-auto mb-4 mx-auto" />
          <div className="space-y-4">
            <div className="flex justify-between">
              <span className="text-sm text-on-surface-variant">Disciplina</span>
              <span className="text-sm font-medium text-on-surface">{goal.discipline}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-on-surface-variant">Data alvo</span>
              <span className="text-sm font-medium text-on-surface">
                {new Date(goal.targetDate).toLocaleDateString("pt-BR")}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-on-surface-variant">Início do ciclo</span>
              <span className="text-sm font-medium text-on-surface">
                {goal.startDate
                  ? new Date(goal.startDate).toLocaleDateString("pt-BR")
                  : "Imediato"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-on-surface-variant">Distância total</span>
              <span className="text-sm font-medium text-on-surface">{(goal.targetDistance / 1000).toFixed(0)}km</span>
            </div>
            {goal.targetTime && (
              <div className="flex justify-between">
                <span className="text-sm text-on-surface-variant">Tempo alvo</span>
                <span className="text-sm font-medium text-on-surface">
                  {formatRaceTime(goal.targetTime)}
                  {goal.targetDistance > 0
                    ? ` (${formatPace(goal.targetTime / (goal.targetDistance / 1000))}/km)`
                    : ""}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-sm text-on-surface-variant">Dias por semana</span>
              <span className="text-sm font-medium text-on-surface">{goal.daysPerWeek}x</span>
            </div>
            {goal.longRunDay && (
              <div className="flex justify-between">
                <span className="text-sm text-on-surface-variant">Dia do longão</span>
                <span className="text-sm font-medium text-on-surface">{goal.longRunDay}</span>
              </div>
            )}
            {goal.benchmarkDate && (
              <div className="flex justify-between">
                <span className="text-sm text-on-surface-variant">Teste de 3 km</span>
                <span className="text-sm font-medium text-on-surface">
                  {new Date(`${goal.benchmarkDate.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR")}
                </span>
              </div>
            )}
            {(goal.threeKmVerifiedAt || goal.threeKmTime > 0) && (
              <div className="flex justify-between">
                <span className="text-sm text-on-surface-variant">Teste de 3 km</span>
                <span className="text-sm font-medium text-on-surface">
                  {formatRaceTime(goal.threeKmTime)}
                  {goal.threeKmVerifiedAt
                    ? ` · verificado em ${new Date(goal.threeKmVerifiedAt).toLocaleDateString("pt-BR")}`
                    : " · declarado"}
                </span>
              </div>
            )}
          </div>
          {goal.status === "pending_benchmark" && (
            <div className="mt-4 rounded-xl border border-primary/20 bg-primary/5 p-3">
              <p className="text-xs text-on-surface">
                Seu Plano será gerado depois que você concluir o teste de 3 km e enviar essa corrida.
              </p>
            </div>
          )}
          {goal.benchmarkRetryAt && (
            <div className="mt-4 rounded-xl border border-outline-variant bg-surface-container-high p-3">
              <p className="flex items-start gap-2 text-xs text-on-surface">
                <AlertTriangle size={14} className="mt-0.5 shrink-0 text-primary" />
                Não encontrei o trecho de 3 km na sua corrida. Registre a volta
                de 3 km e repita o teste de 3 km para eu gerar seu Plano.
              </p>
            </div>
          )}
          {showMinorConservativeNotice && (
            <div className="mt-4 rounded-xl border border-primary/20 bg-primary/5 p-3">
              <p className="text-xs text-on-surface">
                Como sua idade não permite o teste de 3 km, seu Plano foi gerado
                com a base conservadora da sua faixa de idade.
              </p>
            </div>
          )}
        </PerformanceCard>
      </div>

      <PerformanceCard label="Marcos" className="mt-6">
        <div className="space-y-4">
          {goal.milestones.map((m) => (
            <div key={m.id} className="flex items-center gap-3">
              {m.achieved ? (
                <CheckCircle2 className="text-primary shrink-0" size={20} />
              ) : (
                <Circle className="text-surface-container-highest shrink-0" size={20} />
              )}
              <div>
                <p className={cn("text-sm font-medium", m.achieved ? "text-on-surface" : "text-on-surface-variant")}>
                  {m.description}
                </p>
                <p className="text-xs text-on-surface-variant">{(m.target / 1000).toFixed(0)}km</p>
              </div>
            </div>
          ))}
        </div>
      </PerformanceCard>
    </div>
  );
}

export default function GoalPage() {
  const [goal, setGoal] = useState<Goal | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);

  const fetchGoal = async () => {
    const goals = await getGoals();
    setGoal(findCurrentGoal(goals));
  };

  useEffect(() => {
    fetchGoal();
  }, []);

  const handleEdit = (g: Goal) => {
    setEditingGoal(g);
    setShowForm(true);
  };

  const handleDeleted = () => {
    setEditingGoal(null);
    setShowForm(false);
    void fetchGoal();
  };

  if (showForm || !goal) {
    return (
      <div>
        <Header
          title={editingGoal ? "Editar Meta" : "Definir Meta"}
          subtitle={
            editingGoal
              ? "Atualize seu objetivo de corrida"
              : "Configure seu objetivo de corrida"
          }
        />
        <GoalForm
          goal={editingGoal ?? undefined}
          onComplete={async () => {
            await fetchGoal();
            setEditingGoal(null);
            setShowForm(false);
          }}
        />
      </div>
    );
  }

  return <GoalDisplay goal={goal} onEdit={() => handleEdit(goal)} onDeleted={handleDeleted} />;
}
