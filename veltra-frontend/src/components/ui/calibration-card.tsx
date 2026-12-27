"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import {
  decideCalibration,
  getCurrentCalibration,
  retryCalibration,
} from "@/lib/api/calibrations";
import type {
  CalibrationContent,
  CalibrationPaces,
  CalibrationView,
  TrainingSessionType,
} from "@/lib/api/types";
import {
  formatDistanceKm,
  formatLongDate,
  formatNumber,
  formatPace,
  formatWeekRange,
} from "@/lib/format";
import { typeLabels } from "@/lib/training-display";
import { cn } from "@/lib/utils";
import { Button } from "./button";

const NOT_ENOUGH_EVIDENCE_MESSAGE =
  "Ainda não dá para calibrar esta semana. Falta concluir a Sessão de benchmark ou pelo menos duas sessões do plano. Quando houver essa evidência, a Calibração do plano aparece aqui.";

const NOT_ENOUGH_EVIDENCE_PLAN_MESSAGE =
  "Ainda não dá para calibrar esta semana. Falta concluir pelo menos duas sessões do plano. Quando houver essa evidência, a Calibração do plano aparece aqui.";

const REJECTED_MESSAGE =
  "Calibração do plano recusada. Seu plano continua como estava.";

const APPLIED_MESSAGE =
  "Calibração do plano aplicada. As semanas futuras do plano foram atualizadas.";

const FAILED_MESSAGE =
  "Não foi possível gerar a Calibração do plano agora. Tente novamente em instantes.";

const PACE_ROWS: Array<{ key: keyof CalibrationPaces; label: string }> = [
  { key: "easy", label: "Leve" },
  { key: "recovery", label: "Recuperação" },
  { key: "threshold", label: "Limiar" },
  { key: "interval", label: "Intervalado" },
  { key: "rep", label: "Tiros" },
  { key: "goal", label: "Meta" },
];

const STATE_LABELS: Partial<Record<CalibrationView["state"], string>> = {
  not_enough_evidence: "sem evidência",
  partial: "parcial",
  final: "final",
  applied: "aplicada",
  rejected: "recusada",
  failed: "falhou",
};

function sessionTypeLabel(type: string): string {
  return typeLabels[type as TrainingSessionType] ?? type;
}

function ProposalDetails({ content }: { content: CalibrationContent }) {
  const { paces, weeks } = content.changes;
  const changedPaces = PACE_ROWS.filter(
    (row) => paces.before[row.key] !== paces.after[row.key],
  );

  return (
    <div className="mt-3 space-y-4">
      <p className="font-geist text-sm text-on-surface">{content.summary}</p>

      <div>
        <p className="mb-1.5 font-geist text-[11px] font-semibold uppercase tracking-[0.05em] text-on-surface-variant">
          Paces
        </p>
        {changedPaces.length === 0 ? (
          <p className="font-geist text-xs text-on-surface-variant">
            Paces mantidos.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
            {changedPaces.map((row) => (
              <div
                key={row.key}
                className="rounded-lg bg-surface-container-low px-3 py-2 font-geist text-xs"
              >
                <span className="block text-[10px] uppercase tracking-[0.05em] text-on-surface-variant">
                  {row.label}
                </span>
                <span className="text-on-surface-variant line-through">
                  {formatPace(paces.before[row.key])}/km
                </span>{" "}
                <span className="font-semibold text-on-surface">
                  {formatPace(paces.after[row.key])}/km
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <p className="mb-1.5 font-geist text-[11px] font-semibold uppercase tracking-[0.05em] text-on-surface-variant">
          Semanas futuras
        </p>
        {weeks.length === 0 ? (
          <p className="font-geist text-xs text-on-surface-variant">
            Nenhuma sessão futura precisa mudar com a evidência atual.
          </p>
        ) : (
          <div className="space-y-3">
            {weeks.map((week) => (
              <div
                key={week.weekStart}
                className="rounded-lg border border-surface-container-highest bg-surface-container-lowest p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-sora text-sm font-semibold text-on-surface">
                    {formatWeekRange(week.weekStart)}
                  </p>
                  <p className="font-geist text-xs text-on-surface-variant">
                    Volume{" "}
                    <span className="line-through">
                      {formatNumber(week.plannedKmBefore, 1)} km
                    </span>{" "}
                    →{" "}
                    <span className="font-semibold text-on-surface">
                      {formatNumber(week.plannedKmAfter, 1)} km
                    </span>
                    {" · "}Longão{" "}
                    <span className="line-through">
                      {formatNumber(week.longRunKmBefore, 1)} km
                    </span>{" "}
                    →{" "}
                    <span className="font-semibold text-on-surface">
                      {formatNumber(week.longRunKmAfter, 1)} km
                    </span>
                  </p>
                </div>

                <div className="mt-2 divide-y divide-surface-container-high">
                  {week.sessions.map((session) => (
                    <div
                      key={session.sessionId}
                      className="py-2 font-geist text-xs"
                    >
                      <p className="font-semibold text-on-surface">
                        {session.day} · {sessionTypeLabel(session.type)}
                      </p>
                      <div className="mt-0.5 space-y-0.5 text-on-surface-variant">
                        {session.changes.plannedDistance !== undefined && (
                          <p>
                            Distância:{" "}
                            <span className="line-through">
                              {formatDistanceKm(
                                session.before.plannedDistance,
                              )}{" "}
                              km
                            </span>{" "}
                            →{" "}
                            <span className="font-semibold text-on-surface">
                              {formatDistanceKm(
                                session.after.plannedDistance,
                              )}{" "}
                              km
                            </span>
                          </p>
                        )}
                        {session.changes.plannedPace !== undefined && (
                          <p>
                            Pace:{" "}
                            <span className="line-through">
                              {formatPace(session.before.plannedPace)}/km
                            </span>{" "}
                            →{" "}
                            <span className="font-semibold text-on-surface">
                              {formatPace(session.after.plannedPace)}/km
                            </span>
                          </p>
                        )}
                        {session.changes.notes !== undefined &&
                          session.after.notes && (
                            <p>
                              Notas:{" "}
                              <span className="text-on-surface">
                                {session.after.notes}
                              </span>
                            </p>
                          )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function CalibrationCard({
  className,
  onApplied,
}: {
  className?: string;
  onApplied?: () => void;
}) {
  const [view, setView] = useState<CalibrationView | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState("");
  const [applying, setApplying] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [decisionError, setDecisionError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);

    getCurrentCalibration()
      .then((data) => {
        if (!active) return;
        setView(data);
      })
      .catch(() => {
        if (!active) return;
        setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const handleRetry = async () => {
    setRetrying(true);
    setRetryError("");
    try {
      const data = await retryCalibration();
      setView(data);
    } catch (err) {
      const apiError = err as { message?: string };
      setRetryError(
        apiError.message ||
          "Não foi possível tentar gerar a Calibração do plano agora. Tente novamente.",
      );
    } finally {
      setRetrying(false);
    }
  };

  const submitDecision = async (
    decision: "applied" | "rejected",
    reasonText: string | undefined,
    fallbackMessage: string,
  ) => {
    if (!view?.calibration) return;
    setSubmittingDecision(true);
    setDecisionError("");

    const result = await decideCalibration(
      view.calibration.id,
      decision,
      reasonText,
    );

    if ("ok" in result) {
      setDecisionError(result.message ?? fallbackMessage);
    } else {
      setView(result);
      setRejecting(false);
      setApplying(false);
      setReason("");
      if (decision === "applied") onApplied?.();
    }
    setSubmittingDecision(false);
  };

  const handleApply = () =>
    submitDecision(
      "applied",
      undefined,
      "Não foi possível aplicar a Calibração do plano. Tente novamente.",
    );

  const handleReject = () =>
    submitDecision(
      "rejected",
      reason.trim() || undefined,
      "Não foi possível registrar a recusa da Calibração do plano. Tente novamente.",
    );

  if (loading && !view) {
    return (
      <div
        className={cn(
          "mb-4 flex items-center gap-2 rounded-xl border border-surface-container-highest bg-surface-container-lowest px-4 py-3 font-geist text-xs text-on-surface-variant",
          className,
        )}
      >
        <Loader2 size={16} className="animate-spin" />
        Carregando a Calibração do plano...
      </div>
    );
  }

  if (loadError) {
    return (
      <div
        className={cn(
          "mb-4 flex items-center justify-between gap-3 rounded-xl border border-error/30 bg-error-container/40 px-4 py-3",
          className,
        )}
      >
        <p className="flex items-center gap-2 font-geist text-xs text-on-error-container">
          <AlertTriangle size={16} />
          Não foi possível carregar a Calibração do plano.
        </p>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setReloadKey((key) => key + 1)}
        >
          <RefreshCw size={14} /> Tentar novamente
        </Button>
      </div>
    );
  }

  if (!view || view.state === "no_plan" || view.state === "not_started") {
    return null;
  }

  const calibration = view.calibration;
  const content = calibration?.content ?? null;
  const canDecide =
    (view.state === "partial" || view.state === "final") && view.applicable;

  return (
    <div
      className={cn(
        "mb-4 rounded-xl border border-surface-container-highest bg-surface-container-lowest p-4",
        className,
      )}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 font-geist text-[11px] font-semibold uppercase tracking-[0.05em] text-on-surface-variant">
          <Sparkles size={14} className="text-primary" />
          Calibração do plano
        </p>
        <span className="rounded-full bg-surface-container-highest px-2.5 py-0.5 font-geist text-[10px] font-semibold uppercase tracking-[0.05em] text-on-surface-variant">
          {STATE_LABELS[view.state] ?? view.state}
        </span>
      </div>

      {view.state === "not_enough_evidence" && (
        <div className="space-y-2">
          <p className="font-geist text-xs text-on-surface-variant">
            {view.missingEvidence?.benchmarkCompleted
              ? NOT_ENOUGH_EVIDENCE_PLAN_MESSAGE
              : NOT_ENOUGH_EVIDENCE_MESSAGE}
          </p>
          {view.missingEvidence && (
            <ul className="list-disc space-y-1 pl-4 font-geist text-xs text-on-surface-variant">
              {!view.missingEvidence.benchmarkCompleted && (
                <li>Sessão de benchmark não concluída.</li>
              )}
              {view.missingEvidence.completedSessions <
                view.missingEvidence.requiredSessions && (
                <li>
                  {view.missingEvidence.completedSessions} de{" "}
                  {view.missingEvidence.requiredSessions} sessões do plano
                  concluídas.
                </li>
              )}
            </ul>
          )}
        </div>
      )}

      {view.state === "failed" && (
        <div className="space-y-3">
          <p className="flex items-center gap-2 font-geist text-xs text-on-error-container">
            <AlertTriangle size={16} />
            {FAILED_MESSAGE}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              loading={retrying}
              onClick={() => void handleRetry()}
            >
              <RefreshCw size={14} /> Tentar novamente
            </Button>
            {retryError && (
              <p className="font-geist text-xs text-on-error-container">
                {retryError}
              </p>
            )}
          </div>
        </div>
      )}

      {content && <ProposalDetails content={content} />}

      {calibration?.decision?.decision === "applied" && (
        <div className="mt-3 rounded-lg bg-surface-container-high px-3 py-2 font-geist text-xs text-on-surface-variant">
          <p className="flex items-center gap-2 font-semibold">
            <CheckCircle2 size={14} />
            {APPLIED_MESSAGE}
          </p>
          <p className="mt-1 text-[11px]">
            Decidida em {formatLongDate(calibration.decision.decidedAt)}
          </p>
        </div>
      )}

      {calibration?.decision?.decision === "rejected" && (
        <div className="mt-3 rounded-lg bg-surface-container-high px-3 py-2 font-geist text-xs text-on-surface-variant">
          <p className="flex items-center gap-2 font-semibold">
            <X size={14} />
            {REJECTED_MESSAGE}
          </p>
          {calibration.decision.reason && (
            <p className="mt-1">Motivo: {calibration.decision.reason}</p>
          )}
          <p className="mt-1 text-[11px]">
            Decidida em {formatLongDate(calibration.decision.decidedAt)}
          </p>
        </div>
      )}

      {canDecide && calibration && (
        <div className="mt-4 space-y-2">
          {!applying && !rejecting && (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={submittingDecision}
                onClick={() => {
                  setApplying(true);
                  setDecisionError("");
                }}
              >
                <CheckCircle2 size={14} /> Calibrar plano
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={submittingDecision}
                onClick={() => {
                  setRejecting(true);
                  setDecisionError("");
                }}
              >
                <X size={14} /> Rejeitar
              </Button>
            </div>
          )}
          {applying && (
            <div className="space-y-2 rounded-lg border border-surface-container-highest bg-surface-container-low px-3 py-2">
              <p className="font-geist text-xs text-on-surface">
                Aplicar a Calibração recalcula as sessões futuras do plano. A
                semana 1, dias passados e sessões concluídas ficam como estão.
                Confirmar?
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  loading={submittingDecision}
                  disabled={submittingDecision}
                  onClick={() => void handleApply()}
                >
                  Confirmar aplicação
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={submittingDecision}
                  onClick={() => {
                    setApplying(false);
                    setDecisionError("");
                  }}
                >
                  Cancelar
                </Button>
              </div>
            </div>
          )}
          {rejecting && (
            <div className="space-y-2">
              <label
                htmlFor={`calibration-reason-${calibration.id}`}
                className="block font-geist text-xs font-semibold text-on-surface"
              >
                Por que você recusou a Calibração do plano? (opcional)
              </label>
              <textarea
                id={`calibration-reason-${calibration.id}`}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={500}
                rows={2}
                placeholder="Por que você recusou a Calibração do plano? (opcional)"
                className="w-full rounded-md border border-surface-container-highest bg-surface-container-lowest px-3 py-2 font-geist text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  loading={submittingDecision}
                  disabled={submittingDecision}
                  onClick={() => void handleReject()}
                >
                  Confirmar rejeição
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={submittingDecision}
                  onClick={() => {
                    setRejecting(false);
                    setReason("");
                    setDecisionError("");
                  }}
                >
                  Cancelar
                </Button>
              </div>
            </div>
          )}
          {decisionError && (
            <p className="font-geist text-xs text-on-error-container">
              {decisionError}
            </p>
          )}
        </div>
      )}

      {(view.state === "partial" || view.state === "final") &&
        !view.applicable && (
          <p className="mt-3 font-geist text-xs text-on-surface-variant">
            Esta Calibração não está mais aplicável ao plano atual.
          </p>
        )}
    </div>
  );
}
