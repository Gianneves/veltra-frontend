"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Sparkles,
  Trophy,
} from "lucide-react";
import { getWeeklyReview, generateWeeklyReview, decideWeeklyReviewProposal } from "@/lib/api/weekly-reviews";
import { applySessionChange } from "@/lib/api/training";
import { useCoachUpdates } from "@/hooks/use-coach-updates";
import type {
  WeeklyReviewContent,
  WeeklyReviewDecision,
  WeeklyReviewMetrics,
  WeeklyReviewProposal,
  WeeklyReviewSessionStatus,
  WeeklyReviewState,
  WeeklyReviewView,
} from "@/lib/api/types";
import { formatDistanceKm, formatPace } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { DataDisplay } from "./data-display";
import { ProposalCard, type ProposalCardStatus } from "./proposal-card";
import { StatItem } from "./stat-item";

const POLL_INTERVAL_MS = 3000;
const POLL_TIMEOUT_MS = 60000;

const SESSION_STATUS_LABELS: Record<WeeklyReviewSessionStatus, string> = {
  done: "cumprido",
  missed: "omitido",
  swapped: "trocado",
  pending: "pendente",
};

export const STATE_LABELS: Partial<Record<WeeklyReviewState, string>> = {
  waiting_anchor: "aguardando longão",
  pending: "gerando",
  partial: "parcial",
  final: "final",
  failed: "falhou",
};

const REQUEST_LABELS: Partial<Record<WeeklyReviewState, string>> = {
  waiting_anchor: "Pedir balanço",
  partial: "Atualizar balanço",
  failed: "Tentar novamente",
};

export function statusTone(state: WeeklyReviewState): string {
  if (state === "failed") return "bg-error-container text-on-error-container";
  if (state === "pending") return "bg-primary/10 text-primary";
  return "bg-surface-container-highest text-on-surface-variant";
}

function Metrics({ metrics }: { metrics: WeeklyReviewMetrics }) {
  const longRun = metrics.longRun;

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      <div>
        <DataDisplay
          value={`${formatDistanceKm(metrics.actualKm)} / ${formatDistanceKm(metrics.plannedKm)}`}
          unit="km"
          size="sm"
        />
        <p className="mt-0.5 font-geist text-[10px] uppercase tracking-[0.05em] text-on-surface-variant">
          Volume realizado / planejado
        </p>
      </div>
      <StatItem
        label="Aderência"
        value={`${metrics.completedSessions} / ${metrics.plannedSessions}`}
      />
      <StatItem
        label="Longão"
        value={
          longRun
            ? `${formatDistanceKm(longRun.actualKm)} / ${formatDistanceKm(longRun.plannedKm)} km`
            : "sem longão"
        }
      />
      <StatItem
        label="Qualidade"
        value={`${metrics.quality.completed}/${metrics.quality.planned}`}
      />
      <StatItem
        label="Pace planejado"
        value={metrics.pace ? `${formatPace(metrics.pace.planned)}/km` : "sem par"}
      />
      <StatItem
        label="Pace realizado"
        value={metrics.pace ? `${formatPace(metrics.pace.actual)}/km` : "sem par"}
      />
      <StatItem
        label="Extras"
        value={`${metrics.extraActivities}`}
      />
      <StatItem
        label="Status do longão"
        value={longRun ? SESSION_STATUS_LABELS[longRun.status] : "-"}
      />
    </div>
  );
}

function Notes({ metrics }: { metrics: WeeklyReviewMetrics }) {
  const quality = metrics.quality;
  const swapped = quality.swapped > 0 ? ` · ${quality.swapped} trocada(s)` : "";
  const missed = quality.missed > 0 ? ` · ${quality.missed} omitida(s)` : "";
  const pending =
    quality.planned - quality.completed - quality.swapped - quality.missed > 0
      ? " · sessões de qualidade ainda pendentes"
      : "";

  return (
    <div className="mt-3 space-y-1 text-xs text-on-surface-variant">
      {metrics.noRuns && <p>Não houve corrida registrada nesta semana.</p>}
      {metrics.noRunSessions && (
        <p>O plano não tinha sessão de corrida para comparar.</p>
      )}
      {quality.planned > 0 && (
        <p>
          Qualidade: {quality.completed} cumprida(s)
          {swapped}
          {missed}
          {pending}.
        </p>
      )}
      {metrics.extraActivities > 0 && (
        <p>
          {metrics.extraActivities} atividade(s) extra(s) entraram no volume, sem
          vínculo com o plano.
        </p>
      )}
    </div>
  );
}

function ReviewContent({ content }: { content: WeeklyReviewContent }) {
  return (
    <div className="mt-4 space-y-4">
      <p className="font-geist text-sm text-on-surface">{content.overview}</p>

      {content.wentWell.length > 0 && (
        <div>
          <p className="mb-1 font-geist text-[11px] font-semibold uppercase tracking-[0.05em] text-on-surface-variant">
            O que foi bem
          </p>
          <ul className="space-y-1">
            {content.wentWell.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 font-geist text-xs text-on-surface-variant"
              >
                <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-primary" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      )}

      {content.toImprove.length > 0 && (
        <div>
          <p className="mb-1 font-geist text-[11px] font-semibold uppercase tracking-[0.05em] text-on-surface-variant">
            O que melhorar
          </p>
          <ul className="space-y-1">
            {content.toImprove.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 font-geist text-xs text-on-surface-variant"
              >
                <AlertTriangle
                  size={14}
                  className="mt-0.5 shrink-0 text-on-surface-variant"
                />
                {item}
              </li>
            ))}
          </ul>
        </div>
      )}

      {content.goalLink && (
        <p className="rounded-lg bg-primary/5 px-3 py-2 font-geist text-xs text-primary">
          {content.goalLink}
        </p>
      )}

      {content.achievements.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {content.achievements.map((achievement) => (
            <span
              key={`${achievement.kind}-${achievement.name}-${achievement.date}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 font-geist text-[11px] text-primary"
            >
              <Trophy size={12} />
              <span className="font-semibold">{achievement.name}</span>
              <span>{achievement.detail}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

type PendingDecision = { key: string; action: "apply" | "reject" };

function ProposalList({
  proposals,
  decisions,
  canDecide,
  decisionErrors,
  pendingDecision,
  onApply,
  onReject,
}: {
  proposals: WeeklyReviewProposal[];
  decisions: WeeklyReviewDecision[];
  canDecide: boolean;
  decisionErrors: Record<string, string>;
  pendingDecision: PendingDecision | null;
  onApply: (proposal: WeeklyReviewProposal) => void;
  onReject: (proposal: WeeklyReviewProposal, reason: string) => void;
}) {
  const decisionByKey = new Map(
    decisions.map((decision) => [decision.proposalKey, decision]),
  );
  const historical = decisions.filter(
    (decision) =>
      !proposals.some((proposal) => proposal.key === decision.proposalKey),
  );

  if (proposals.length === 0 && historical.length === 0) return null;

  return (
    <div className="mt-4 space-y-3">
      <p className="font-geist text-[11px] font-semibold uppercase tracking-[0.05em] text-on-surface-variant">
        Propostas para as próximas semanas
      </p>
      {proposals.map((proposal) => {
        const decision = decisionByKey.get(proposal.key);
        const error = decisionErrors[proposal.key];
        const status: ProposalCardStatus | undefined = decision
          ? decision.decision
          : error
            ? "error"
            : undefined;
        const pending = pendingDecision?.key === proposal.key;

        return (
          <ProposalCard
            key={proposal.key}
            before={proposal.before}
            changes={proposal.changes}
            reason={proposal.reason}
            status={status}
            errorMessage={error}
            canDecide={canDecide}
            applying={pending && pendingDecision?.action === "apply"}
            rejecting={pending && pendingDecision?.action === "reject"}
            onApply={() => onApply(proposal)}
            onReject={(reason) => onReject(proposal, reason)}
          />
        );
      })}

      {historical.length > 0 && (
        <div className="space-y-1 rounded-lg bg-surface-container-low px-3 py-2">
          <p className="font-geist text-[10px] font-semibold uppercase tracking-[0.05em] text-on-surface-variant">
            Decisões anteriores
          </p>
          {historical.map((decision) => (
            <p
              key={`${decision.proposalKey}-${decision.decidedAt}`}
              className="font-geist text-xs text-on-surface-variant"
            >
              <span className="font-semibold text-on-surface">
                {decision.reason.proposal}
              </span>{" "}
              — {decision.decision === "applied" ? "aplicada" : "rejeitada"}
              {decision.reason.athlete
                ? ` (motivo: ${decision.reason.athlete})`
                : ""}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export function WeeklyReviewCard({ weekStart }: { weekStart: string }) {
  const [view, setView] = useState<WeeklyReviewView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [polling, setPolling] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [requesting, setRequesting] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [pendingDecision, setPendingDecision] = useState<PendingDecision | null>(
    null,
  );
  const [decisionErrors, setDecisionErrors] = useState<Record<string, string>>(
    {},
  );
  const { markSeen } = useCoachUpdates();
  const review = view?.review ?? null;
  const reviewId = review?.id ?? null;
  const reviewSignature = review?.content
    ? JSON.stringify({
        status: review.status,
        content: review.content,
        metrics: review.metrics,
        proposals: review.proposals,
        lateActivities: review.lateActivities,
      })
    : null;

  useEffect(() => {
    if (!reviewId || !reviewSignature) return;
    void markSeen([{ kind: "weekly_review", contentId: reviewId }]);
  }, [reviewId, reviewSignature, markSeen]);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const startedAt = Date.now();

    setLoading(true);
    setError(false);
    setRequestError(null);

    const load = async () => {
      try {
        const data = await getWeeklyReview(weekStart);
        if (!active) return;
        setView(data);
        setError(false);

        const shouldPoll =
          data.state === "pending" &&
          Date.now() - startedAt < POLL_TIMEOUT_MS;
        setPolling(shouldPoll);

        if (shouldPoll) {
          timer = setTimeout(load, POLL_INTERVAL_MS);
        }
      } catch {
        if (!active) return;
        setError(true);
        setPolling(false);
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [weekStart, reloadKey]);

  const requestReview = async () => {
    setRequesting(true);
    setRequestError(null);

    try {
      const data = await generateWeeklyReview(weekStart);
      setView(data);

      if (data.state === "pending") {
        setReloadKey((key) => key + 1);
      }
    } catch (err) {
      const apiError = err as { message?: string };
      setRequestError(
        apiError.message || "Não foi possível atualizar o balanço da semana.",
      );
    } finally {
      setRequesting(false);
    }
  };

  const clearDecisionError = (key: string) =>
    setDecisionErrors((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });

  const applyProposal = async (proposal: WeeklyReviewProposal) => {
    if (!view?.review) return;

    clearDecisionError(proposal.key);
    setPendingDecision({ key: proposal.key, action: "apply" });

    const applied = await applySessionChange(
      proposal.planId,
      proposal.sessionId,
      proposal.changes,
    );

    if (!applied.ok) {
      setDecisionErrors((current) => ({
        ...current,
        [proposal.key]:
          applied.message ??
          "Não foi possível aplicar a mudança. Tente novamente.",
      }));
      setPendingDecision(null);
      return;
    }

    const result = await decideWeeklyReviewProposal(
      view.review.id,
      proposal.key,
      "applied",
    );

    if ("ok" in result) {
      setDecisionErrors((current) => ({
        ...current,
        [proposal.key]:
          result.message ??
          "A mudança foi aplicada, mas não foi possível registrar a decisão.",
      }));
    } else {
      setView(result);
    }

    setPendingDecision(null);
  };

  const rejectProposal = async (
    proposal: WeeklyReviewProposal,
    reason: string,
  ) => {
    if (!view?.review) return;

    clearDecisionError(proposal.key);
    setPendingDecision({ key: proposal.key, action: "reject" });

    const result = await decideWeeklyReviewProposal(
      view.review.id,
      proposal.key,
      "rejected",
      reason || undefined,
    );

    if ("ok" in result) {
      setDecisionErrors((current) => ({
        ...current,
        [proposal.key]:
          result.message ?? "Não foi possível registrar a rejeição.",
      }));
    } else {
      setView(result);
    }

    setPendingDecision(null);
  };

  if (loading && !view) {
    return (
      <div className="mb-4 flex items-center gap-2 rounded-xl border border-surface-container-highest bg-surface-container-lowest px-4 py-3 font-geist text-xs text-on-surface-variant">
        <Loader2 size={16} className="animate-spin" />
        Carregando o balanço da semana...
      </div>
    );
  }

  if (error) {
    return (
      <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-error/30 bg-error-container/40 px-4 py-3">
        <p className="flex items-center gap-2 font-geist text-xs text-on-error-container">
          <AlertTriangle size={16} />
          Não foi possível carregar o balanço da semana.
        </p>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setReloadKey((key) => key + 1)}
        >
          <RefreshCw size={14} /> Atualizar
        </Button>
      </div>
    );
  }

  if (!view || view.state === "no_plan" || view.state === "not_started") {
    return null;
  }

  return (
    <div className="mb-4 rounded-xl border border-surface-container-highest bg-surface-container-lowest p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 font-geist text-[11px] font-semibold uppercase tracking-[0.05em] text-on-surface-variant">
          <Sparkles size={14} className="text-primary" />
          Balanço da semana
        </p>
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 font-geist text-[10px] font-semibold uppercase tracking-[0.05em]",
            statusTone(view.state),
          )}
        >
          {STATE_LABELS[view.state] ?? view.state}
        </span>
      </div>

      {view.state === "waiting_anchor" && (
        <p className="font-geist text-xs text-on-surface-variant">
          {view.anchor.type === null
            ? "O balanço desta semana nasce no fim do domingo."
            : `O balanço nasce quando ${
                view.anchor.type === "race" ? "a prova" : "o longão"
              } da semana for concluído.`}
        </p>
      )}

      {view.state === "pending" && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 font-geist text-xs text-on-surface-variant">
            <Loader2 size={14} className="animate-spin" />
            Gerando o balanço da semana...
          </p>
          {!polling && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              <RefreshCw size={14} /> Atualizar
            </Button>
          )}
        </div>
      )}

      {view.state === "failed" && (
        <p className="flex items-center gap-2 font-geist text-xs text-on-error-container">
          <AlertTriangle size={16} />
          Não foi possível gerar o balanço desta semana. Tente novamente em
          instantes.
        </p>
      )}

      {REQUEST_LABELS[view.state] && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            loading={requesting}
            onClick={() => void requestReview()}
          >
            <Sparkles size={14} /> {REQUEST_LABELS[view.state]}
          </Button>
          {requestError && (
            <p className="font-geist text-xs text-on-error-container">
              {requestError}
            </p>
          )}
        </div>
      )}

      {view.review && (
        <>
          <Metrics metrics={view.review.metrics} />
          <Notes metrics={view.review.metrics} />
          {view.review.lateActivities && (
            <p className="mt-3 flex items-start gap-2 rounded-lg bg-primary/5 px-3 py-2 font-geist text-xs text-primary">
              <RefreshCw size={14} className="mt-0.5 shrink-0" />
              {view.review.lateActivities.note}
            </p>
          )}
          {view.review.content && (
            <ReviewContent content={view.review.content} />
          )}
          <ProposalList
            proposals={view.review?.proposals ?? []}
            decisions={view.review?.decisions ?? []}
            canDecide={view.state === "partial" || view.state === "final"}
            decisionErrors={decisionErrors}
            pendingDecision={pendingDecision}
            onApply={(proposal) => void applyProposal(proposal)}
            onReject={(proposal, reason) => void rejectProposal(proposal, reason)}
          />
        </>
      )}
    </div>
  );
}
