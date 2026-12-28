export function formatPace(secondsPerKm: number): string {
  if (!secondsPerKm || !Number.isFinite(secondsPerKm) || secondsPerKm <= 0) {
    return "-";
  }
  const total = Math.round(secondsPerKm);
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return `${min}:${sec.toString().padStart(2, "0")}`;
}

export function formatPaceFromMps(mps: number): string {
  if (!mps || !Number.isFinite(mps) || mps <= 0) return "-";
  return formatPace(1000 / mps);
}

export function formatTime(seconds: number): string {
  if (!seconds) return "0min";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h${m}min` : `${m}min`;
}

export function formatNumber(value: number, maximumFractionDigits = 0): string {
  if (!Number.isFinite(value)) return "0";
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits }).format(value);
}

export function formatElevation(meters: number): string {
  if (!meters || !Number.isFinite(meters) || meters <= 0) return "0";
  return formatNumber(meters);
}

export function formatRaceTime(seconds: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return "-";
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = h > 0 ? m.toString().padStart(2, "0") : m.toString();
  return h > 0
    ? `${h}:${mm}:${s.toString().padStart(2, "0")}`
    : `${mm}:${s.toString().padStart(2, "0")}`;
}

export function formatDuration(seconds: number): string {
  if (!seconds) return "0s";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return `${h}h${m}min${s}s`;
}

export function formatLocalDateLabel(value: string): string {
  const date = parseDateInput(value);
  if (!date) return value || "-";
  const formatted = date.toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatActivityDate(value: string): string {
  if (!value) return "-";
  const formatted = new Date(value).toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatActivityDateTime(value: string): string {
  if (!value) return "-";
  const date = new Date(value);
  const day = date.toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
  const time = date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const formatted = `${day} · ${time}`;
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatLongDate(value: string): string {
  if (!value) return "-";
  return new Date(value).toLocaleString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatMonthLabel(value: string): string {
  if (!value) return "-";
  const formatted = new Date(value).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatWeekRange(value: string): string {
  if (!value) return "-";
  const start = new Date(value);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const format = (date: Date) =>
    date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  return `${format(start)} a ${format(end)}`;
}

export function formatDistanceKm(meters: number, fractionDigits = 1): string {
  if (!Number.isFinite(meters)) return "0";
  return (meters / 1000).toFixed(fractionDigits);
}

export function parseDateInput(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export function formatDateInput(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function formatCalendarDate(value: string): string {
  if (!value) return "-";
  const date = parseDateInput(value);
  if (!date) return "-";
  return date.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function shiftDateInput(value: string, days: number): string {
  const date = parseDateInput(value);
  if (!date) return "";
  date.setDate(date.getDate() + days);
  return formatDateInput(date);
}

export function validateBenchmarkDateInput(
  value: string,
  targetDate: string,
  today: string,
): string {
  const date = parseDateInput(value);
  if (!value || !date) {
    return "Informe um dia válido para o teste de 3 km.";
  }
  const todayDate = parseDateInput(today);
  if (todayDate && date.getTime() < todayDate.getTime()) {
    return "O dia do teste de 3 km precisa ser hoje ou uma data futura.";
  }
  const target = parseDateInput(targetDate);
  if (target && date.getTime() >= target.getTime()) {
    return "O dia do teste de 3 km precisa ser anterior à data alvo.";
  }
  return "";
}
