"use client";

import { useState } from "react";
import { type Beat, describe } from "@/components/pulse";
import { cx } from "@/components/ui";
import { ms, pct, plural } from "@/lib/format";

// --- Scales ------------------------------------------------------------------------------

/** Rounds a maximum up to a readable axis top: 1, 2, 2.5 or 5 times a power of ten. */
function niceMax(value: number): number {
  if (value <= 0) return 100;
  const power = 10 ** Math.floor(Math.log10(value));
  const n = value / power;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * power;
}

const axisMs = (v: number) => (v === 0 ? "0" : v >= 1000 ? `${+(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`);

function laneTone(beat: Beat): string {
  if (beat.checks === 0 || beat.uptime === null) return "bg-line-soft";
  if (beat.uptime >= 99.5) return "bg-ok/80";
  if (beat.uptime >= 95) return "bg-warn";
  return "bg-bad";
}

/** Runs of consecutive buckets that have a response time; gaps break the line. */
function segments(beats: Beat[]): { i: number; v: number }[][] {
  const runs: { i: number; v: number }[][] = [];
  let current: { i: number; v: number }[] = [];
  beats.forEach((beat, i) => {
    if (beat.avgMs === null) {
      if (current.length) runs.push(current);
      current = [];
    } else current.push({ i, v: beat.avgMs });
  });
  if (current.length) runs.push(current);
  return runs;
}

// --- Response time + availability --------------------------------------------------------

/**
 * Response time as a line over time, with an availability lane underneath that shares
 * the same time axis. Hover, or focus and use the arrow keys, to read one bucket.
 */
export function ResponseChart({
  beats,
  label,
  height = 220,
  threshold,
}: {
  beats: Beat[];
  label: string;
  height?: number;
  /** Draws a dashed "slow" line at this response time, in ms. */
  threshold?: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const n = beats.length;
  const peak = Math.max(0, ...beats.map((b) => b.avgMs ?? 0));
  const top = niceMax(Math.max(peak * 1.1, threshold ? threshold * 1.15 : 0, 1));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * top);
  const x = (i: number) => ((i + 0.5) / n) * 100;
  const y = (v: number) => (1 - v / top) * 100;
  const runs = segments(beats);
  const shown = active !== null ? beats[active] : null;
  const every = Math.ceil(n / 6);

  function onMove(event: React.MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(((event.clientX - rect.left) / rect.width) * n);
    setActive(Math.min(n - 1, Math.max(0, index)));
  }

  function onKey(event: React.KeyboardEvent) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const step = event.key === "ArrowRight" ? 1 : -1;
    setActive((current) => Math.min(n - 1, Math.max(0, (current ?? n) + step)));
  }

  return (
    <figure className="select-none">
      <figcaption className="sr-only">{label}</figcaption>
      <div className="grid grid-cols-[3.25rem_1fr] gap-x-2">
        {/* Y axis */}
        <div className="relative" style={{ height }} aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2 text-[11px] text-faint" style={{ top: `${y(t)}%` }}>
              {axisMs(t)}
            </span>
          ))}
        </div>

        {/* Plot */}
        <div
          role="img"
          aria-label={`${label}. ${shown ? describe(shown) : "Use the arrow keys to read each period."}`}
          tabIndex={0}
          onKeyDown={onKey}
          onMouseMove={onMove}
          onMouseLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          className="relative rounded-sm outline-offset-4"
          style={{ height }}
        >
          {ticks.map((t) => (
            <span key={t} aria-hidden className={cx("absolute inset-x-0 border-t", t === 0 ? "border-line" : "border-line-soft")} style={{ top: `${y(t)}%` }} />
          ))}
          {threshold !== undefined && threshold < top && (
            <span aria-hidden className="absolute inset-x-0 border-t border-dashed border-warn/60" style={{ top: `${y(threshold)}%` }}>
              <span className="absolute right-0 -translate-y-full pb-0.5 text-[11px] text-warn">Slow above {axisMs(threshold)}</span>
            </span>
          )}

          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
            <defs>
              <linearGradient id="rt-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--color-ice)" stopOpacity="0.22" />
                <stop offset="100%" stopColor="var(--color-ice)" stopOpacity="0" />
              </linearGradient>
            </defs>
            {runs.map((run) => {
              const line = run.map((p, k) => `${k ? "L" : "M"}${x(p.i)},${y(p.v)}`).join("");
              const area = `${line}L${x(run[run.length - 1].i)},100L${x(run[0].i)},100Z`;
              return (
                <g key={run[0].i} className="chart-draw">
                  <path d={area} fill="url(#rt-fill)" />
                  <path d={line} fill="none" stroke="var(--color-ice)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
                </g>
              );
            })}
          </svg>

          {/* A lone point between gaps still needs a mark. */}
          {runs
            .filter((run) => run.length === 1)
            .map(([p]) => (
              <span key={p.i} aria-hidden className="absolute size-2 -translate-1/2 rounded-full bg-ice" style={{ left: `${x(p.i)}%`, top: `${y(p.v)}%` }} />
            ))}

          {shown && active !== null && (
            <>
              <span aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-muted/40" style={{ left: `${x(active)}%` }} />
              {shown.avgMs !== null && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute size-2.5 -translate-1/2 rounded-full bg-ice ring-2 ring-panel"
                  style={{ left: `${x(active)}%`, top: `${y(shown.avgMs)}%` }}
                />
              )}
              <Tooltip beat={shown} left={x(active)} />
            </>
          )}
        </div>

        {/* Availability lane */}
        <span className="mt-3 text-right text-[11px] leading-3 text-faint" aria-hidden>
          Uptime
        </span>
        <div aria-hidden className="mt-3 flex h-3 gap-[2px]" onMouseMove={onMove} onMouseLeave={() => setActive(null)}>
          {beats.map((beat, i) => (
            <span
              key={beat.key}
              className={cx("h-full flex-1 rounded-[2px] transition-opacity", laneTone(beat), active !== null && active !== i && "opacity-50")}
            />
          ))}
        </div>

        {/* X axis */}
        <span />
        <div aria-hidden className="relative mt-2 h-4 text-[11px] text-faint">
          {beats.map((beat, i) =>
            i % every === 0 || i === n - 1 ? (
              <span
                key={beat.key}
                className={cx(
                  "absolute whitespace-nowrap",
                  i === n - 1 ? "-translate-x-full" : i === 0 ? "" : "-translate-x-1/2",
                  // Narrow screens get every other label, and none crowding "Now".
                  i !== 0 && i !== n - 1 && ((i / every) % 2 === 1 || n - 1 - i < every) && "max-sm:hidden",
                )}
                style={{ left: i === n - 1 ? "100%" : i === 0 ? 0 : `${x(i)}%` }}
              >
                {i === n - 1 ? "Now" : beat.tick}
              </span>
            ) : null,
          )}
        </div>
      </div>

      {/* The same numbers as a table, for screen readers. */}
      <table className="sr-only">
        <caption>{label}</caption>
        <thead>
          <tr>
            <th>Period</th>
            <th>Average response</th>
            <th>Uptime</th>
            <th>Checks</th>
          </tr>
        </thead>
        <tbody>
          {beats.map((b) => (
            <tr key={b.key}>
              <td>{b.label}</td>
              <td>{ms(b.avgMs)}</td>
              <td>{pct(b.uptime)}</td>
              <td>{b.checks}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function Tooltip({ beat, left }: { beat: Beat; left: number }) {
  const align = left < 18 ? "translate-x-2" : left > 82 ? "-translate-x-[calc(100%+0.5rem)]" : "-translate-x-1/2";
  const upTone = beat.uptime === null ? "text-muted" : beat.uptime >= 99.5 ? "text-ok" : beat.uptime >= 95 ? "text-warn" : "text-bad";
  return (
    <div
      aria-hidden
      className={cx("pointer-events-none absolute top-1 z-10 w-48 rounded-lg bg-panel/95 px-3 py-2.5 text-xs shadow-xl ring-1 ring-line backdrop-blur", align)}
      style={{ left: `${left}%` }}
    >
      <p className="mb-1.5 font-medium text-text">{beat.label}</p>
      {beat.checks === 0 ? (
        <p className="text-muted">No checks</p>
      ) : (
        <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
          <dt className="text-muted">Response</dt>
          <dd className="text-right text-text">{beat.avgMs !== null ? ms(beat.avgMs) : "All failed"}</dd>
          <dt className="text-muted">Uptime</dt>
          <dd className={cx("text-right", upTone)}>{pct(beat.uptime)}</dd>
          <dt className="text-muted">Checks</dt>
          <dd className="text-right text-text">{plural(beat.checks, "check")}</dd>
        </dl>
      )}
    </div>
  );
}

// --- Small pieces --------------------------------------------------------------------------

/** A decorative trend line for a stat tile; the tile's number carries the meaning. */
export function Sparkline({ values, className, tone = "ice", floor }: { values: (number | null)[]; className?: string; tone?: "ice" | "ok" | "warn" | "bad"; floor?: number }) {
  const known = values.filter((v): v is number => v !== null);
  if (known.length < 2) return <span aria-hidden className={cx("block", className)} />;
  const max = Math.max(...known);
  const min = floor ?? Math.min(...known);
  const span = max - min || 1;
  const n = values.length;
  let d = "";
  let pen = false;
  values.forEach((v, i) => {
    if (v === null) {
      pen = false;
      return;
    }
    d += `${pen ? "L" : "M"}${(i / (n - 1)) * 100},${92 - ((v - min) / span) * 84}`;
    pen = true;
  });
  return (
    <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className={cx("block overflow-visible", className)}>
      <path d={d} fill="none" stroke={`var(--color-${tone})`} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

type Slice = { key: string; label: string; count: number; color: string };

/** How many monitors are in each state, as one segmented bar with a labelled legend. */
export function Distribution({ slices, className }: { slices: Slice[]; className?: string }) {
  const total = slices.reduce((sum, s) => sum + s.count, 0) || 1;
  const shown = slices.filter((s) => s.count > 0);
  return (
    <div className={className}>
      <div aria-hidden className="flex h-2 gap-[2px] overflow-hidden rounded-full">
        {shown.map((s) => (
          <span key={s.key} className={cx("h-full first:rounded-l-full last:rounded-r-full", s.color)} style={{ width: `${(s.count / total) * 100}%` }} />
        ))}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
        {shown.map((s) => (
          <li key={s.key} className="inline-flex items-center gap-1.5">
            <span aria-hidden className={cx("size-2 rounded-[2px]", s.color)} />
            <span className="text-text">{s.count}</span> {s.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
