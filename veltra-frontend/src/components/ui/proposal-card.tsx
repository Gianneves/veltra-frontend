"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { formatDistanceKm, formatPace } from "@/lib/format";
import { typeLabels } from "@/lib/training-display";
import type {
  CoachProposal,
  GuidanceProposalKind,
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

  const isReturnSession = kind === "return_session";
  const isDeactivation = changes.type === "rest" && before.type !== "rest";
  const isActivation = before.type === "rest" && changes.type !== undefined;

  const rows: { label: string; from?: string; to: string }[] = [];

  if (changes.day) {
    rows.push({ label: "Dia", from: before.day, to: changes.day });
  } else if (isReturnSession) {
    rows.push({ label: "Dia", to: before.day });
  }
  if (changes.type) {
    rows.push({
      label: "Tipo",
      from: typeLabel(before.type),
      to: typeLabel(changes.type),
    });
  }
  if (!isDeactivation && changes.plannedDistance !== undefined) {
    rows.push({
      label: "Distância",
      from: isActivation ? "—" : distanceLabel(before.plannedDistance),
      to: distanceLabel(changes.plannedDistance),
    });
  }
  if (!isDeactivation && changes.plannedPace !== undefined) {
    rows.push({
      label: "Pace",
      from: isActivation ? "—" : formatProposalPace(before.plannedPace),
      to: formatProposalPace(changes.plannedPace),
    });
  }
  if (changes.notes) {
    rows.push({ label: "Observações", to: changes.notes });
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
        {isReturnSession ? "Proposta de sessão de retorno" : "Proposta de mudança"}
      </p>
      {reason && (
        <p className="mt-1 font-geist text-sm text-on-surface-variant">{reason}</p>
      )}
      {isReturnSession ? (
        <p className="mt-1 font-geist text-sm text-on-surface-variant">
          Este descanso vira a sessão de retorno no mesmo dia.
        </p>
      ) : (
        isActivation && (
          <p className="mt-1 font-geist text-sm text-on-surface-variant">
            Este descanso vira treino no mesmo dia.
          </p>
        )
      )}
      {isDeactivation && (
        <p className="mt-1 font-geist text-sm text-on-surface-variant">
          Este treino vira descanso (distância zerada).
        </p>
      )}

      <div className="mt-3 space-y-1.5">
        {rows.map((row) => (
          <div
            key={row.label}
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
