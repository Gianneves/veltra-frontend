"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Pencil,
  RefreshCw,
  Ruler,
  Save,
  Trash2,
} from "lucide-react";
import {
  acceptBodyMeasurementsConsent,
  deleteBodyMeasurement,
  getBodyMeasurements,
  revokeBodyMeasurementsConsent,
  saveBodyMeasurement,
} from "@/lib/api/body-measurements";
import type {
  BodyMeasurementField,
  BodyMeasurementInput,
  BodyMeasurementRecord,
  BodyMeasurementsView,
  BodyMeasurementValues,
} from "@/lib/api/types";
import {
  formatCalendarDate,
  formatDateInput,
  formatNumber,
} from "@/lib/format";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./alert-dialog";
import { Button } from "./button";
import { PerformanceCard } from "./performance-card";

const FIELDS: Array<{
  key: BodyMeasurementField;
  label: string;
  unit: "kg" | "cm";
}> = [
  { key: "weightKg", label: "Peso (kg)", unit: "kg" },
  { key: "heightCm", label: "Altura (cm)", unit: "cm" },
  { key: "waistCm", label: "Cintura (cm)", unit: "cm" },
  { key: "hipCm", label: "Quadril (cm)", unit: "cm" },
  { key: "armCm", label: "Braço (cm)", unit: "cm" },
  { key: "thighCm", label: "Coxa (cm)", unit: "cm" },
];

const NO_CONSENT_MESSAGE =
  "Você ainda não aceitou o uso das suas medidas corporais.";
const EMPTY_MESSAGE = "Você ainda não tem medidas corporais registradas.";

const LOAD_ERROR_MESSAGE =
  "Não foi possível carregar as Medidas corporais.";
const SAVE_FALLBACK =
  "Não foi possível salvar as Medidas corporais. Tente novamente.";
const ACCEPT_FALLBACK =
  "Não foi possível aceitar o Consentimento de medidas corporais. Tente novamente.";
const DELETE_FALLBACK =
  "Não foi possível excluir o registro de Medidas corporais. Tente novamente.";
const REVOKE_FALLBACK =
  "Não foi possível revogar o Consentimento de medidas corporais. Tente novamente.";

const SUCCESS_ACCEPT = "Consentimento de medidas corporais aceito.";
const SUCCESS_SAVE = "Medidas corporais salvas com sucesso.";
const SUCCESS_DELETE = "Registro de medidas excluído.";
const SUCCESS_REVOKE = "Consentimento de medidas corporais revogado.";

const INPUT_CLASS =
  "w-full rounded-md border border-surface-container-highest bg-surface-container-lowest px-3 py-2 font-geist text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary";

function emptyFields(): Record<BodyMeasurementField, string> {
  return {
    weightKg: "",
    heightCm: "",
    waistCm: "",
    hipCm: "",
    armCm: "",
    thighCm: "",
  };
}

function fieldsFromValues(
  values: BodyMeasurementValues,
): Record<BodyMeasurementField, string> {
  const fields = emptyFields();
  for (const field of FIELDS) {
    const value = values[field.key];
    fields[field.key] =
      value === null || value === undefined ? "" : String(value);
  }
  return fields;
}

function fieldsToInput(
  fields: Record<BodyMeasurementField, string>,
): BodyMeasurementInput {
  const payload: BodyMeasurementInput = {};
  for (const field of FIELDS) {
    const raw = fields[field.key].trim();
    payload[field.key] = raw === "" ? null : Number(raw);
  }
  return payload;
}

function serverMessage(err: unknown, fallback: string): string {
  if (err !== null && typeof err === "object") {
    const apiError = err as { message?: unknown; code?: unknown };
    const message =
      typeof apiError.message === "string" ? apiError.message.trim() : "";
    // O client devolve `statusText` (em inglês) quando o corpo não é JSON ou traz
    // `message` em lista; só a mensagem de erro de regra (com `code`) em pt-BR
    // deve prevalecer sobre o fallback.
    const hasCode =
      typeof apiError.code === "string" && apiError.code.length > 0;
    if (message.length > 0 && hasCode) return message;
  }
  return fallback;
}

export function BodyMeasurementsCard({ className }: { className?: string }) {
  const [view, setView] = useState<BodyMeasurementsView | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const [date, setDate] = useState(() => formatDateInput(new Date()));
  const [fields, setFields] = useState(emptyFields);

  const [saving, setSaving] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [revoking, setRevoking] = useState(false);

  const [deleteDate, setDeleteDate] = useState<string | null>(null);
  const [revokeOpen, setRevokeOpen] = useState(false);

  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [dialogError, setDialogError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);

    getBodyMeasurements()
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

  const loadRecordIntoForm = (value: string) => {
    setDate(value);
    const record = view?.measurements.find((item) => item.date === value);
    setFields(record ? fieldsFromValues(record) : emptyFields());
  };

  const handleDateChange = (value: string) => {
    setFeedback("");
    setError("");
    loadRecordIntoForm(value);
  };

  const handleEdit = (record: BodyMeasurementRecord) => {
    setFeedback("");
    setError("");
    loadRecordIntoForm(record.date);
  };

  const handleSave = async () => {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const updated = await saveBodyMeasurement(
        date,
        fieldsToInput(fields),
      );
      setView(updated);
      setFeedback(SUCCESS_SAVE);
    } catch (err) {
      setError(serverMessage(err, SAVE_FALLBACK));
    } finally {
      setSaving(false);
    }
  };

  const handleAccept = async () => {
    setAccepting(true);
    setError("");
    setFeedback("");
    try {
      const updated = await acceptBodyMeasurementsConsent();
      setView(updated);
      setDate(formatDateInput(new Date()));
      setFields(emptyFields());
      setFeedback(SUCCESS_ACCEPT);
    } catch (err) {
      setError(serverMessage(err, ACCEPT_FALLBACK));
    } finally {
      setAccepting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteDate) return;
    setDeleting(true);
    setDialogError("");
    try {
      const updated = await deleteBodyMeasurement(deleteDate);
      setView(updated);
      if (deleteDate === date) setFields(emptyFields());
      setDeleteDate(null);
      setFeedback(SUCCESS_DELETE);
    } catch (err) {
      setDialogError(serverMessage(err, DELETE_FALLBACK));
    } finally {
      setDeleting(false);
    }
  };

  const handleRevoke = async () => {
    setRevoking(true);
    setDialogError("");
    try {
      const updated = await revokeBodyMeasurementsConsent();
      setView(updated);
      setDate(formatDateInput(new Date()));
      setFields(emptyFields());
      setRevokeOpen(false);
      setFeedback(SUCCESS_REVOKE);
    } catch (err) {
      setDialogError(serverMessage(err, REVOKE_FALLBACK));
    } finally {
      setRevoking(false);
    }
  };

  const today = formatDateInput(new Date());
  const measurements = view
    ? [...view.measurements].sort((a, b) => b.date.localeCompare(a.date))
    : [];

  return (
    <PerformanceCard
      label="Medidas corporais"
      icon={<Ruler size={14} className="text-primary" />}
      className={className}
      action={
        view?.consent ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setDialogError("");
              setRevokeOpen(true);
            }}
          >
            <Trash2 size={14} />
            Revogar consentimento
          </Button>
        ) : undefined
      }
    >
      {loading && !view ? (
        <div className="flex items-center gap-2 py-6 font-geist text-xs text-on-surface-variant">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          Carregando as Medidas corporais...
        </div>
      ) : loadError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-error/30 bg-error-container/40 px-3 py-2">
          <p className="flex items-center gap-2 font-geist text-xs text-on-error-container">
            <AlertTriangle size={16} />
            {LOAD_ERROR_MESSAGE}
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            <RefreshCw size={14} /> Tentar novamente
          </Button>
        </div>
      ) : !view ? null : (
        <div className="space-y-4">
          {feedback && (
            <p
              role="status"
              className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 font-geist text-xs text-on-surface"
            >
              <CheckCircle2 size={14} className="text-primary" />
              {feedback}
            </p>
          )}
          {error && (
            <p
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-error/30 bg-error-container/40 px-3 py-2 font-geist text-xs text-on-error-container"
            >
              <AlertTriangle size={14} />
              {error}
            </p>
          )}

          {!view.consent ? (
            <div className="space-y-3">
              <p className="font-geist text-sm text-on-surface-variant">
                {NO_CONSENT_MESSAGE}
              </p>
              <Button
                loading={accepting}
                onClick={() => void handleAccept()}
              >
                <CheckCircle2 size={16} />
                Aceitar consentimento
              </Button>
            </div>
          ) : (
            <>
              {measurements.length === 0 ? (
                <p className="font-geist text-sm text-on-surface-variant">
                  {EMPTY_MESSAGE}
                </p>
              ) : (
                <>
                  <div>
                    <p className="mb-2 font-geist text-[11px] font-semibold uppercase tracking-[0.05em] text-on-surface-variant">
                      Último valor
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {FIELDS.map((field) => {
                        const entry = view.latest[field.key];
                        return (
                          <div
                            key={field.key}
                            className="rounded-lg bg-surface-container-low px-3 py-2"
                          >
                            <p className="font-geist text-[11px] text-on-surface-variant">
                              {field.label}
                            </p>
                            <p className="font-sora text-sm font-semibold text-on-surface">
                              {entry
                                ? `${formatNumber(entry.value, 2)} ${field.unit}`
                                : "-"}
                            </p>
                            {entry && (
                              <p className="font-geist text-[10px] text-on-surface-variant">
                                {formatCalendarDate(entry.date)}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 font-geist text-[11px] font-semibold uppercase tracking-[0.05em] text-on-surface-variant">
                      Histórico
                    </p>
                    <div className="space-y-2">
                      {measurements.map((record) => (
                        <div
                          key={record.id}
                          className="rounded-lg border border-surface-container-highest bg-surface-container-lowest p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-sora text-sm font-semibold text-on-surface">
                              {formatCalendarDate(record.date)}
                            </p>
                            <div className="flex flex-wrap gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleEdit(record)}
                              >
                                <Pencil size={13} />
                                Editar
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setDialogError("");
                                  setDeleteDate(record.date);
                                }}
                              >
                                <Trash2 size={13} />
                                Excluir registro
                              </Button>
                            </div>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-geist text-xs text-on-surface-variant">
                            {FIELDS.map((field) => {
                              const value = record[field.key];
                              if (value === null || value === undefined) {
                                return null;
                              }
                              return (
                                <span key={field.key}>
                                  {field.label}:{" "}
                                  <span className="font-semibold text-on-surface">
                                    {formatNumber(value, 2)} {field.unit}
                                  </span>
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div className="space-y-3 rounded-lg border border-surface-container-highest bg-surface-container-low p-3">
                <p className="font-geist text-xs font-semibold text-on-surface">
                  Registro por data
                </p>
                <div>
                  <label
                    htmlFor="body-measurement-date"
                    className="mb-1.5 block font-geist text-xs font-medium text-on-surface-variant"
                  >
                    Data
                  </label>
                  <input
                    id="body-measurement-date"
                    type="date"
                    max={today}
                    value={date}
                    onChange={(event) => handleDateChange(event.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {FIELDS.map((field) => (
                    <div key={field.key}>
                      <label
                        htmlFor={`body-measurement-${field.key}`}
                        className="mb-1.5 block font-geist text-xs font-medium text-on-surface-variant"
                      >
                        {field.label}
                      </label>
                      <input
                        id={`body-measurement-${field.key}`}
                        type="number"
                        min="0"
                        step="any"
                        inputMode="decimal"
                        value={fields[field.key]}
                        onChange={(event) =>
                          setFields((prev) => ({
                            ...prev,
                            [field.key]: event.target.value,
                          }))
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                  ))}
                </div>
                <Button loading={saving} onClick={() => void handleSave()}>
                  <Save size={16} />
                  Salvar medidas
                </Button>
              </div>

              <AlertDialog
                open={deleteDate !== null}
                onOpenChange={(open) => {
                  if (!open && !deleting) {
                    setDeleteDate(null);
                    setDialogError("");
                  }
                }}
              >
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Excluir as medidas desta data?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      {deleteDate
                        ? `As medidas de ${formatCalendarDate(deleteDate)} serão removidas.`
                        : ""}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  {dialogError && (
                    <p
                      role="alert"
                      className="font-geist text-xs text-on-error-container"
                    >
                      {dialogError}
                    </p>
                  )}
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={deleting}>
                      Cancelar
                    </AlertDialogCancel>
                    <AlertDialogAction
                      disabled={deleting}
                      onClick={(event) => {
                        event.preventDefault();
                        void handleDelete();
                      }}
                    >
                      {deleting ? "Excluindo..." : "Excluir"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              <AlertDialog
                open={revokeOpen}
                onOpenChange={(open) => {
                  if (!open && !revoking) {
                    setRevokeOpen(false);
                    setDialogError("");
                  }
                }}
              >
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Revogar consentimento?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      Revogar o consentimento apaga todas as suas medidas
                      corporais. Deseja continuar?
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  {dialogError && (
                    <p
                      role="alert"
                      className="font-geist text-xs text-on-error-container"
                    >
                      {dialogError}
                    </p>
                  )}
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={revoking}>
                      Cancelar
                    </AlertDialogCancel>
                    <AlertDialogAction
                      disabled={revoking}
                      onClick={(event) => {
                        event.preventDefault();
                        void handleRevoke();
                      }}
                    >
                      {revoking ? "Revogando..." : "Revogar"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </>
          )}
        </div>
      )}
    </PerformanceCard>
  );
}
