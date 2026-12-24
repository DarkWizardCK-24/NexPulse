"use client";

import { ms, pct, plural } from "@/lib/format";
import type { HistoryBucket, SeriesPoint } from "@/lib/types";

/** One time window of health checks: a bucket on the response chart. */
export type Beat = {
  key: string;
  label: string; // "14:00 to 15:00", "21 Dec"
  tick: string; // short axis label: "14:00", "21 Dec"
  checks: number;
  uptime: number | null;
  avgMs: number | null;
};

export function describe(beat: Beat): string {
  if (beat.checks === 0) return `${beat.label}: no checks`;
  const speed = beat.avgMs !== null ? `, average ${ms(beat.avgMs)}` : ", every check failed";
  return `${beat.label}: ${pct(beat.uptime)} up${speed}, ${plural(beat.checks, "check")}`;
}

const hourLabel = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });
const tickDay = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
const dayLabel = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" });

function hourRange(start: Date): string {
  const end = new Date(start.getTime() + 3600_000);
  return `${hourLabel.format(start)} to ${hourLabel.format(end)}`;
}

/** The last 24 hours, one bar per hour, oldest first; hours without checks stay as gaps. */
export function beatsFromSeries(series: SeriesPoint[]): Beat[] {
  const byHour = new Map(series.map((p) => [new Date(p.hour).getTime(), p]));
  const now = new Date();
  now.setUTCMinutes(0, 0, 0); // server hours are UTC; local zones can be offset by 30 or 45 min
  return Array.from({ length: 24 }, (_, i) => {
    const start = new Date(now.getTime() - (23 - i) * 3600_000);
    const point = byHour.get(start.getTime());
    return {
      key: String(start.getTime()),
      label: hourRange(start),
      tick: hourLabel.format(start),
      checks: point?.checks ?? 0,
      uptime: point?.uptime ?? null,
      avgMs: point?.avg_ms ?? null,
    };
  });
}

/** A monitor's history, with empty periods filled in so the bars line up with time. */
export function beatsFromHistory(buckets: HistoryBucket[], range: "24h" | "7d" | "30d"): Beat[] {
  if (range === "24h") {
    return beatsFromSeries(buckets.map((b) => ({ hour: b.start, checks: b.checks, uptime: b.uptime, avg_ms: b.avg_ms })));
  }
  // Day buckets are whole UTC days.
  const byDay = new Map(buckets.map((b) => [new Date(b.start).getTime(), b]));
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const days = range === "7d" ? 7 : 30;
  return Array.from({ length: days }, (_, i) => {
    const start = new Date(today.getTime() - (days - 1 - i) * 86400_000);
    const bucket = byDay.get(start.getTime());
    return {
      key: String(start.getTime()),
      label: dayLabel.format(start),
      tick: tickDay.format(start),
      checks: bucket?.checks ?? 0,
      uptime: bucket?.uptime ?? null,
      avgMs: bucket?.avg_ms ?? null,
    };
  });
}
