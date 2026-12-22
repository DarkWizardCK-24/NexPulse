import type { Status } from "./types";

export function ms(value: number | null | undefined): string {
  if (value === null || value === undefined) return "No data";
  return value >= 1000 ? `${(value / 1000).toFixed(value >= 10_000 ? 0 : 1)} s` : `${value} ms`;
}

export function pct(value: number | null | undefined): string {
  if (value === null || value === undefined) return "No data";
  if (value === 100) return "100%";
  return `${value >= 99 ? value.toFixed(2) : value.toFixed(1)}%`;
}

export function duration(seconds: number): string {
  if (seconds < 60) return `${Math.max(0, Math.round(seconds))} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
  return `${Math.floor(hours / 24)} days`;
}

export function ago(iso: string | null | undefined): string {
  if (!iso) return "Never";
  const seconds = (Date.now() - new Date(iso).getTime()) / 1000;
  if (seconds < 0) return "Just now"; // clock skew
  if (seconds < 45) return "Just now";
  return `${duration(seconds)} ago`;
}

export function until(iso: string): string {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
  return seconds <= 30 ? "Any moment" : `In ${duration(seconds)}`;
}

const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });
const dayFormat = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });

export const dateTime = (iso: string) => dateTimeFormat.format(new Date(iso));
export const time = (iso: string) => timeFormat.format(new Date(iso));
export const day = (iso: string) => dayFormat.format(new Date(iso));

export const STATUS_TEXT: Record<Status | "not_monitored" | "paused", string> = {
  operational: "Working",
  degraded: "Having problems",
  down: "Down",
  unknown: "Waiting for first check",
  not_monitored: "Not monitored",
  paused: "Paused",
};

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

export function interval(seconds: number): string {
  if (seconds < 3600) return `Every ${seconds / 60} min`;
  if (seconds < 86400) return seconds === 3600 ? "Every hour" : `Every ${seconds / 3600} h`;
  return "Once a day";
}
