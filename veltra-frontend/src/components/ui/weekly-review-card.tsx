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
import { getWeeklyReview } from "@/lib/api/weekly-reviews";
import type {
  WeeklyReviewSessionStatus,
  WeeklyReviewState,
  WeeklyReviewStatus,
  WeeklyReviewView,
} from "@/lib/api/types";
import { formatPace } from "@/lib/format";
import { cn } from "@/lib/utils";
import { StatItem } from "./stat-item";

const POLL_INTERVAL_MS = 3000;
const POLL_TIMEOUT_MS = 60000;

const SESSION_STATUS_LABELS: Record<WeeklyReviewSessionStatus, string> = {
  done: "cumprido",
  missed: "omitido",
  swapped: "trocado",
  pending: "pendente",
};

const STATUS_LABELS: Record<WeeklyReviewStatus, string> = {
  pending: "gerando",
  partial: "parcial",
  final: "final",
  failed: "falhou",
};

const STATE_LABELS: Partial<Record<WeeklyReviewState, string>> = {
  waiting_anchor: "aguardando longão",
  pending: "gerando",
  partial: "parcial",
  final: "final",
  failed: "falhou",
};

function distanceInKm(meters: number): string {
  return (meters / 1000).toFixed(1);
}

function statusTone(state: WeeklyReviewState): string {
  if (state === "failed") return "bg-red-100 text-red-700";
  if (state === "final") return "bg-primary/10 text-primary";
  if (state === "pending") return "bg-amber-100 text-amber-700";
  return "bg-surface-container-highest text-on-surface-variant";
}

function Metrics({ view }: { view: WeeklyReviewView }) {
  const metrics = view.review?.metrics;
  if (!metrics) return null;

  const longRun = metrics.longRun;

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      <StatItem
        label="Volume"
        value={`${distanceInKm(metrics.actualKm)} / ${distanceInKm(metrics.plannedKm)} km`}
      />
      <StatItem
        label="Sessões"
        value={`${metrics.completedSessions} / ${metrics.plannedSessions}`}
      />
      <StatItem
        label="Longão"
        value={
          longRun
            ? `${distanceInKm(longRun.actualKm)} / ${distanceInKm(longRun.plannedKm)} km`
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
        label="Longão"
        value={longRun ? SESSION_STATUS_LABELS[longRun.status] : "-"}
      />
    </div>
  );
}

function Notes({ view }: { view: WeeklyReviewView }) {
  const metrics = view.review?.metrics;
  if (!metrics) return null;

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

function ReviewContent({ view }: { view: WeeklyReviewView }) {
  const content = view.review?.content;
  if (!content) return null;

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
                  className="mt-0.5 shrink-0 text-amber-600"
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
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 font-geist text-[11px] text-amber-800"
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

export function WeeklyReviewCard({ weekStart }: { weekStart: string }) {
  const [view, setView] = useState<WeeklyReviewView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [polling, setPolling] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const startedAt = Date.now();

    setLoading(true);
    setError(false);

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
      <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3">
        <p className="flex items-center gap-2 font-geist text-xs text-red-700">
          <AlertTriangle size={16} />
          Não foi possível carregar o balanço da semana.
        </p>
        <button
          type="button"
          onClick={() => setReloadKey((key) => key + 1)}
          className="inline-flex items-center gap-1 font-geist text-xs font-semibold text-red-700"
        >
          <RefreshCw size={14} /> Atualizar
        </button>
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
          {view.review ? STATUS_LABELS[view.review.status] : STATE_LABELS[view.state] ?? view.state}
        </span>
      </div>

      {view.state === "waiting_anchor" && (
        <p className="font-geist text-xs text-on-surface-variant">
          O balanço nasce quando o longão
          {view.anchor.type === "race" ? " ou a prova" : ""} da semana for concluído.
        </p>
      )}

      {view.state === "pending" && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 font-geist text-xs text-on-surface-variant">
            <Loader2 size={14} className="animate-spin" />
            Gerando o balanço da semana...
          </p>
          {!polling && (
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="inline-flex items-center gap-1 font-geist text-xs font-semibold text-primary"
            >
              <RefreshCw size={14} /> Atualizar
            </button>
          )}
        </div>
      )}

      {view.state === "failed" && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 font-geist text-xs text-red-700">
            <AlertTriangle size={16} />
            Não foi possível gerar o balanço desta semana. Tente novamente em
            instantes.
          </p>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="inline-flex items-center gap-1 font-geist text-xs font-semibold text-primary"
          >
            <RefreshCw size={14} /> Tentar de novo
          </button>
        </div>
      )}

      {view.review && (
        <>
          <Metrics view={view} />
          <Notes view={view} />
          <ReviewContent view={view} />
        </>
      )}
    </div>
  );
}
