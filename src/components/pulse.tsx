"use client";

import { useState } from "react";
import { cx } from "@/components/ui";
import { ms, pct, plural } from "@/lib/format";
import type { HistoryBucket, SeriesPoint } from "@/lib/types";

/** One bar of the heartbeat strip: a time window of health checks. */
export type Beat = {
  key: string;
  label: string; // "14:00 to 15:00", "21 Dec"
  checks: number;
  uptime: number | null;
  avgMs: number | null;
};

function tone(beat: Beat): string {
  if (beat.checks === 0 || beat.uptime === null) return "bg-line/70";
  if (beat.uptime >= 99.5) return "bg-ok";
  if (beat.uptime >= 95) return "bg-warn";
  return "bg-bad";
}

function describe(beat: Beat): string {
  if (beat.checks === 0) return `${beat.label}: no checks`;
  const speed = beat.avgMs !== null ? `, average ${ms(beat.avgMs)}` : ", every check failed";
  return `${beat.label}: ${pct(beat.uptime)} up${speed}, ${plural(beat.checks, "check")}`;
}

/**
 * Bar height is response time (taller = slower), colour is uptime.
 * Hover, or focus and use the arrow keys, to read a bar.
 */
export function PulseStrip({
  beats,
  height = 120,
  label,
  summary,
}: {
  beats: Beat[];
  height?: number;
  label: string;
  summary?: React.ReactNode;
}) {
  const [active, setActive] = useState<number | null>(null);
  const slowest = Math.max(1, ...beats.map((b) => b.avgMs ?? 0));
  const shown = active !== null ? beats[active] : null;

  function onKey(event: React.KeyboardEvent) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const step = event.key === "ArrowRight" ? 1 : -1;
    setActive((current) => Math.min(beats.length - 1, Math.max(0, (current ?? beats.length) + step)));
  }

  return (
    <figure>
      <figcaption aria-live="polite" className="mb-3 min-h-5 text-sm text-muted">
        {shown ? describe(shown) : summary}
      </figcaption>
      <div
        role="img"
        aria-label={`${label}. ${beats.map(describe).join(". ")}`}
        tabIndex={0}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
        onMouseLeave={() => setActive(null)}
        className="scope flex items-end gap-[3px] rounded-lg px-1.5 pt-3 pb-1.5 ring-1 ring-line-soft"
        style={{ height, backgroundSize: `calc(100% / ${beats.length}) 25%` }}
      >
        {beats.map((beat, index) => {
          const allFailed = beat.checks > 0 && beat.avgMs === null;
          const size = beat.checks === 0 ? 0.06 : allFailed ? 1 : Math.max(0.12, (beat.avgMs ?? 0) / slowest);
          return (
            <div
              key={beat.key}
              onMouseEnter={() => setActive(index)}
              className="flex h-full min-w-0 flex-1 items-end"
            >
              <div
                className={cx(
                  "pulse-bar w-full rounded-[3px] transition-opacity",
                  tone(beat),
                  active !== null && active !== index && "opacity-45",
                )}
                style={{ height: `${size * 100}%`, animationDelay: `${index * 16}ms` }}
              />
            </div>
          );
        })}
      </div>
    </figure>
  );
}

const hourLabel = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });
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
      checks: bucket?.checks ?? 0,
      uptime: bucket?.uptime ?? null,
      avgMs: bucket?.avg_ms ?? null,
    };
  });
}
