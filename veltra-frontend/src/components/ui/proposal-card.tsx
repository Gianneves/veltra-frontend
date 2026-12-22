"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { formatDistanceKm, formatPace, formatWeekRange } from "@/lib/format";
import { typeLabels } from "@/lib/training-display";
import type {
  CoachProposal,
  GuidanceProposalKind,
  ProposalBefore,
  ProposalChanges,
  ProposalSessionBefore,
  ProposalSessionChanges,
  ProposalWeeksWindow,
  TrainingSessionType,
} from "@/lib/api/types";
import { Button } from "./button";

export type ProposalCardStatus =
  | "applied"
  | "discarded"
  | "rejected"
  | "error";

function typeLabel(type: string): string {
  return typeLabels[type as TrainingSessionType] ?? type;
}

function distanceLabel(meters: number): string {
  return `${formatDistanceKm(meters)} km`;
}

function formatProposalPace(pace: number): string {
  return pace > 0 ? `${formatPace(pace)}/km` : "livre";
}

function isWeeksWindow(
  value: ProposalBefore | ProposalChanges,
): value is ProposalWeeksWindow {
  return (
    !!value &&
    typeof value === "object" &&
    Array.isArray((value as ProposalWeeksWindow).weeks)
  );
}

export function ProposalCard({
  kind,
  before,
  changes,
  reason,
  status,
  errorMessage,
  applying = false,
  rejecting = false,
  canDecide = true,
  onApply,
  onDiscard,
  onReject,
}: {
  kind?: GuidanceProposalKind;
  before: CoachProposal["before"];
  changes: CoachProposal["changes"];
  reason: string;
  status?: ProposalCardStatus;
  errorMessage?: string;
  applying?: boolean;
  rejecting?: boolean;
  canDecide?: boolean;
  onApply?: () => void;
  onDiscard?: () => void;
  onReject?: (reason: string) => void;
}) {
  const [confirmingReject, setConfirmingReject] = useState(false);
  const [athleteReason, setAthleteReason] = useState("");

  const freezeBefore = isWeeksWindow(before) ? before : null;
  const freezeChanges = isWeeksWindow(changes) ? changes : null;
  const isProgressionFreeze =
    kind === "progression_freeze" || freezeBefore !== null || freezeChanges !== null;
  const sessionBefore = isWeeksWindow(before)
    ? null
    : (before as ProposalSessionBefore);
  const sessionChanges = isWeeksWindow(changes)
    ? null
    : (changes as ProposalSessionChanges);
  const isReturnSession = kind === "return_session";
  const isDeactivation =
    sessionChanges?.type === "rest" && sessionBefore?.type !== "rest";
  const isActivation =
    sessionBefore?.type === "rest" && sessionChanges?.type !== undefined;
  const changeCopy = isProgressionFreeze
    ? "As duas semanas seguintes ficam limitadas ao volume da semana do relato, sem apagar sessões."
    : isReturnSession
      ? "Este descanso vira a sessão de retorno no mesmo dia."
      : isDeactivation
        ? "Este treino vira descanso (distância zerada)."
        : isActivation
          ? "Este descanso vira treino no mesmo dia."
          : null;

  const rows: { label: string; from?: string; to: string }[] = [];

  if (isProgressionFreeze && freezeBefore && freezeChanges) {
    freezeChanges.weeks.forEach((week, index) => {
      const beforeWeek =
        freezeBefore.weeks.find((item) => item.weekStart === week.weekStart) ??
        freezeBefore.weeks[index];
      rows.push({
        label: formatWeekRange(week.weekStart),
        from: beforeWeek ? distanceLabel(beforeWeek.plannedKm) : undefined,
        to: distanceLabel(week.plannedKm),
      });
    });
  } else if (sessionBefore && sessionChanges) {
    if (sessionChanges.day) {
      rows.push({ label: "Dia", from: sessionBefore.day, to: sessionChanges.day });
    } else if (isReturnSession) {
      rows.push({ label: "Dia", to: sessionBefore.day });
    }
    if (sessionChanges.type) {
      rows.push({
        label: "Tipo",
        from: typeLabel(sessionBefore.type),
        to: typeLabel(sessionChanges.type),
      });
    }
    if (!isDeactivation && sessionChanges.plannedDistance !== undefined) {
      rows.push({
        label: "Distância",
        from: isActivation ? "—" : distanceLabel(sessionBefore.plannedDistance),
        to: distanceLabel(sessionChanges.plannedDistance),
      });
    }
    if (!isDeactivation && sessionChanges.plannedPace !== undefined) {
      rows.push({
        label: "Pace",
        from: isActivation ? "—" : formatProposalPace(sessionBefore.plannedPace),
        to: formatProposalPace(sessionChanges.plannedPace),
      });
    }
    if (sessionChanges.notes) {
      rows.push({ label: "Observações", to: sessionChanges.notes });
    }
  }

  if (status === "discarded") {
    return <p className="mt-3 text-xs text-on-surface-variant">Proposta descartada.</p>;
  }

  if (status === "rejected") {
    return (
      <div className="mt-3 rounded-lg border border-surface-container-highest bg-surface-container-low p-4">
        <p className="flex items-center gap-1.5 font-geist text-sm font-semibold text-on-surface-variant">
          <X size={14} />
          Proposta rejeitada por você
        </p>
        {reason && (
          <p className="mt-1 font-geist text-xs text-on-surface-variant">{reason}</p>
        )}
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-lg border border-primary/30 bg-primary/5 p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-primary">
        {isProgressionFreeze
          ? "Proposta de congelamento da progressão"
          : isReturnSession
            ? "Proposta de sessão de retorno"
            : "Proposta de mudança"}
      </p>
      {reason && (
        <p className="mt-1 font-geist text-sm text-on-surface-variant">{reason}</p>
      )}
      {changeCopy && (
        <p className="mt-1 font-geist text-sm text-on-surface-variant">
          {changeCopy}
        </p>
      )}

      <div className="mt-3 space-y-1.5">
        {rows.map((row, index) => (
          <div
            key={`${row.label}-${index}`}
            className="flex items-baseline justify-between gap-3 font-geist text-sm"
          >
            <span className="text-on-surface-variant">{row.label}</span>
            <span className="text-right">
              {row.from && (
                <span className="mr-2 text-on-surface-variant line-through">
                  {row.from}
                </span>
              )}
              <span className="font-semibold text-on-surface">{row.to}</span>
            </span>
          </div>
        ))}
      </div>

      {status === "applied" ? (
        <p className="mt-3 flex items-center gap-1.5 font-geist text-sm font-semibold text-primary">
          <Check size={14} />
          Mudança aplicada ao seu plano
        </p>
      ) : (
        <>
          {canDecide && (
            <div className="mt-3 flex flex-wrap gap-2">
              {onApply && (
                <Button size="sm" onClick={onApply} loading={applying}>
                  Aplicar mudança
                </Button>
              )}
              {onDiscard && (
                <Button size="sm" variant="ghost" onClick={onDiscard}>
                  <X size={14} />
                  Descartar
                </Button>
              )}
              {onReject && !confirmingReject && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setConfirmingReject(true)}
                >
                  Rejeitar
                </Button>
              )}
            </div>
          )}

          {onReject && confirmingReject && (
            <div className="mt-3 space-y-2">
              <textarea
                value={athleteReason}
                onChange={(event) => setAthleteReason(event.target.value)}
                maxLength={500}
                rows={2}
                placeholder="Motivo da rejeição (opcional)"
                className="w-full rounded-md border border-surface-container-highest bg-surface-container-lowest px-3 py-2 font-geist text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  loading={rejecting}
                  onClick={() => onReject(athleteReason.trim())}
                >
                  Confirmar rejeição
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setConfirmingReject(false);
                    setAthleteReason("");
                  }}
                >
                  Cancelar
                </Button>
              </div>
            </div>
          )}

          {status === "error" && (
            <p className="mt-2 font-geist text-xs text-error">
              {errorMessage ?? "Não foi possível aplicar a mudança. Tente novamente."}
            </p>
          )}
        </>
      )}
    </div>
  );
}
