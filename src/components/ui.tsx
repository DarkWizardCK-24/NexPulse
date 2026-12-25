"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { STATUS_TEXT } from "@/lib/format";
import type { Status } from "@/lib/types";

export function cx(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

// --- Status ----------------------------------------------------------------------------

type AnyStatus = Status | "not_monitored" | "paused";

const STATUS_COLOR: Record<AnyStatus, string> = {
  operational: "bg-ok",
  degraded: "bg-warn",
  down: "bg-bad",
  unknown: "bg-transparent ring-1 ring-inset ring-idle",
  not_monitored: "bg-transparent ring-1 ring-inset ring-faint",
  paused: "bg-idle",
};

// Shape as well as colour, so status reads without colour vision.
const STATUS_SHAPE: Record<AnyStatus, string> = {
  operational: "rounded-full",
  degraded: "rotate-45 rounded-[1px] scale-[0.85]",
  down: "rounded-[2px]",
  unknown: "rounded-full",
  not_monitored: "rounded-full",
  paused: "rounded-[1px] w-1",
};

export function StatusMark({ status, className }: { status: AnyStatus; className?: string }) {
  return <span aria-hidden className={cx("inline-block size-2.5 shrink-0", STATUS_COLOR[status], STATUS_SHAPE[status], className)} />;
}

export function StatusLabel({ status, paused, className }: { status: AnyStatus; paused?: boolean; className?: string }) {
  const shown: AnyStatus = paused ? "paused" : status;
  return (
    <span className={cx("inline-flex items-center gap-2 whitespace-nowrap", className)}>
      <StatusMark status={shown} />
      <span>{STATUS_TEXT[shown]}</span>
    </span>
  );
}

/** A tinted chip for status: the main way a row says how it's doing. */
const PILL: Record<AnyStatus, string> = {
  operational: "bg-ok/12 text-ok ring-ok/25",
  degraded: "bg-warn/12 text-warn ring-warn/25",
  down: "bg-bad/14 text-bad ring-bad/30",
  unknown: "bg-raised text-muted ring-line",
  not_monitored: "bg-transparent text-faint ring-line",
  paused: "bg-raised text-muted ring-line",
};

export function StatusPill({ status, paused, children, className }: { status: AnyStatus; paused?: boolean; children?: React.ReactNode; className?: string }) {
  const shown: AnyStatus = paused ? "paused" : status;
  return (
    <span className={cx("inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", PILL[shown], className)}>
      <StatusMark status={shown} className="size-2" />
      {children ?? STATUS_TEXT[shown]}
    </span>
  );
}

/** A small "live" light: a steady dot with a slow ring while data refreshes. */
export function LiveDot({ tone = "ok", className }: { tone?: "ok" | "warn" | "bad" | "idle"; className?: string }) {
  const color = { ok: "bg-ok", warn: "bg-warn", bad: "bg-bad", idle: "bg-idle" }[tone];
  return (
    <span aria-hidden className={cx("relative inline-flex size-2 shrink-0", className)}>
      {tone !== "idle" && <span className={cx("live-ring absolute inset-0 rounded-full", color)} />}
      <span className={cx("relative inline-flex size-2 rounded-full", color)} />
    </span>
  );
}

/** Uptime as a short horizontal meter, coloured by how healthy it is. */
export function Meter({ value, className }: { value: number | null | undefined; className?: string }) {
  const v = value ?? 0;
  const color = value === null || value === undefined ? "bg-line" : v >= 99.5 ? "bg-ok" : v >= 95 ? "bg-warn" : "bg-bad";
  return (
    <span aria-hidden className={cx("block h-1.5 w-full overflow-hidden rounded-full bg-line-soft", className)}>
      <span className={cx("block h-full rounded-full", color)} style={{ width: `${Math.max(2, Math.min(100, v))}%` }} />
    </span>
  );
}

export const statusTextColor: Record<AnyStatus, string> = {
  operational: "text-ok",
  degraded: "text-warn",
  down: "text-bad",
  unknown: "text-muted",
  not_monitored: "text-muted",
  paused: "text-muted",
};

// --- Buttons ---------------------------------------------------------------------------

type Variant = "primary" | "quiet" | "danger";

const BUTTON: Record<Variant, string> = {
  primary: "bg-ice text-on-accent hover:bg-ice/88 font-medium shadow-sm shadow-ice/30",
  quiet: "bg-panel text-text ring-1 ring-inset ring-line hover:bg-raised hover:ring-line-strong",
  danger: "text-bad ring-1 ring-inset ring-bad/40 hover:bg-bad/10",
};

export function Button({
  variant = "quiet",
  busy,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; busy?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || busy}
      aria-busy={busy || undefined}
      className={cx(
        "inline-flex h-9 items-center justify-center gap-2 rounded-lg px-3.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        BUTTON[variant],
        className,
      )}
    >
      {children}
    </button>
  );
}

export function LinkButton({
  href,
  variant = "quiet",
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cx("inline-flex h-9 items-center justify-center gap-2 rounded-lg px-3.5 text-sm transition-colors", BUTTON[variant], className)}
    >
      {children}
    </Link>
  );
}

// --- Forms -----------------------------------------------------------------------------

const CONTROL =
  "w-full rounded-lg bg-deep px-3 py-2 text-sm ring-1 ring-inset ring-line transition-shadow placeholder:text-faint hover:ring-line-strong focus:outline-none focus:ring-2 focus:ring-ice disabled:opacity-60";

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: React.ReactNode;
  children: (id: string) => React.ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cx("grid gap-1.5", className)}>
      <label htmlFor={id} className="text-sm text-muted">
        {label}
      </label>
      {children(id)}
      {hint && <p className="text-xs text-faint">{hint}</p>}
    </div>
  );
}

export function Input({ className, code, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { code?: boolean }) {
  return <input {...props} className={cx(CONTROL, code && "font-code text-[13px]", className)} />;
}

export function TextArea({ className, code, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { code?: boolean }) {
  return <textarea {...props} className={cx(CONTROL, "min-h-24", code && "font-code text-[13px]", className)} />;
}

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx(CONTROL, "pr-8", className)} />;
}

export function Check({
  checked,
  onChange,
  label,
  hint,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: React.ReactNode;
  hint?: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <label className={cx("flex items-start gap-3 text-sm", disabled ? "opacity-60" : "cursor-pointer")}>
      <input
        type="checkbox"
        className="mt-0.5 size-4 shrink-0 accent-[var(--color-ice)]"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        {label}
        {hint && <span className="mt-0.5 block text-xs text-faint">{hint}</span>}
      </span>
    </label>
  );
}

// --- Layout & feedback ---------------------------------------------------------------------

export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-text">
            <Icon name="back" className="size-4" />
            {back.label}
          </Link>
        )}
        <h1 className="text-[1.875rem] leading-tight font-semibold tracking-[-0.02em] text-balance">{title}</h1>
        {description && <div className="mt-1.5 max-w-[70ch] text-muted">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Section({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cx("mt-10 first:mt-0", className)}>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          {description && <p className="mt-0.5 max-w-[70ch] text-sm text-muted">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

const SURFACE = "rounded-xl bg-panel ring-1 ring-line shadow-surface";

export function Panel({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cx(SURFACE, "p-5", className)}>{children}</div>;
}

/** A panel with a header row: the building block of every console screen. */
export function Card({
  title,
  description,
  actions,
  children,
  className,
  flush,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  /** Lists and tables run edge to edge; their rows carry their own padding. */
  flush?: boolean;
}) {
  return (
    <section className={cx(SURFACE, "min-w-0 overflow-hidden", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft px-5 py-3.5">
          <div className="min-w-0">
            {title && <h2 className="text-[0.95rem] font-semibold">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
          </div>
          {actions}
        </header>
      )}
      <div className={flush ? undefined : "p-5"}>{children}</div>
    </section>
  );
}

/** A quiet "see all" link for card headers. */
export function CardLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-xs text-muted hover:text-ice">
      {children}
      <Icon name="chevron" className="size-3.5" />
    </Link>
  );
}

export function Notice({
  tone = "info",
  children,
  className,
}: {
  tone?: "info" | "error" | "warn" | "ok";
  children: React.ReactNode;
  className?: string;
}) {
  const tones = {
    info: "border-ice/30 bg-ice/[0.06]",
    error: "border-bad/35 bg-bad/[0.08]",
    warn: "border-warn/35 bg-warn/[0.08]",
    ok: "border-ok/35 bg-ok/[0.08]",
  };
  const icons = { info: "info", error: "alert", warn: "alert", ok: "check" } as const;
  const iconTone = { info: "text-ice", error: "text-bad", warn: "text-warn", ok: "text-ok" };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cx("flex gap-3 rounded-lg border px-4 py-3 text-sm text-text", tones[tone], className)}>
      <Icon name={icons[tone]} className={cx("mt-0.5 size-4 shrink-0", iconTone[tone])} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-deep/60 px-6 py-12 text-center">
      <span className="mx-auto mb-4 grid size-11 place-items-center rounded-full bg-raised text-ice ring-1 ring-line">
        <Icon name="pulse" className="size-5" />
      </span>
      <p className="font-medium">{title}</p>
      {children && <div className="mx-auto mt-1.5 max-w-[56ch] text-sm text-muted">{children}</div>}
      {action && <div className="mt-5 flex justify-center gap-2">{action}</div>}
    </div>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-16 text-sm text-muted">
      <LiveDot tone="ok" />
      {label}…
    </div>
  );
}

export function Figure({ label, value, tone, sub, extra }: { label: string; value: React.ReactNode; tone?: string; sub?: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={cx("mt-1.5 text-[1.6rem] leading-none font-semibold tracking-tight", tone)}>{value}</dd>
      {sub && <dd className="mt-1.5 text-xs text-faint">{sub}</dd>}
      {extra && <dd>{extra}</dd>}
    </div>
  );
}

/** A metric tile: label, one big number, and room for a small visual underneath. */
export function Stat({
  label,
  value,
  tone,
  sub,
  icon,
  children,
  className,
  onOpen,
}: {
  label: string;
  value: React.ReactNode;
  tone?: string;
  sub?: React.ReactNode;
  icon?: IconName;
  children?: React.ReactNode;
  className?: string;
  /** Makes the whole tile a button, e.g. to open a details dialog. */
  onOpen?: () => void;
}) {
  const body = (
    <>
      <dt className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted uppercase">
        {icon && <Icon name={icon} className="size-3.5 text-faint" />}
        {label}
        {onOpen && (
          <span className="ml-auto inline-flex items-center gap-0.5 text-[11px] font-normal tracking-normal text-faint normal-case transition-colors group-hover:text-ice">
            Details <Icon name="chevron" className="size-3" />
          </span>
        )}
      </dt>
      <dd className={cx("mt-2.5 text-[1.75rem] leading-none font-semibold tracking-tight", tone)}>{value}</dd>
      {sub && <dd className="mt-1.5 text-xs text-faint">{sub}</dd>}
      {children && <dd className="mt-auto pt-3">{children}</dd>}
    </>
  );
  if (!onOpen) return <div className={cx(SURFACE, "flex min-w-0 flex-col p-4", className)}>{body}</div>;
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${label}: details`}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      className={cx(
        SURFACE,
        "group flex min-w-0 cursor-pointer flex-col p-4 text-left transition-shadow hover:ring-line-strong focus-visible:outline-2 focus-visible:outline-ice",
        className,
      )}
    >
      {body}
    </div>
  );
}

/** A modal dialog (native <dialog>): Escape or a click outside closes it. */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cx(
        "m-auto max-h-[85vh] w-[calc(100%-2rem)] overflow-hidden rounded-xl bg-panel p-0 text-text ring-1 ring-line shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-[2px]",
        wide ? "max-w-3xl" : "max-w-xl",
      )}
    >
      {open && (
        <div className="flex max-h-[85vh] flex-col">
          <header className="flex items-start justify-between gap-4 border-b border-line-soft px-5 py-4">
            <div className="min-w-0">
              <h2 className="text-base font-semibold">{title}</h2>
              {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 text-faint transition-colors hover:bg-raised hover:text-text">
              <Icon name="close" className="size-4" />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line-soft px-5 py-3">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}

/** A compact segmented control for ranges and filters. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: { id: T; label: string; count?: number; tone?: string }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cx("inline-flex rounded-lg bg-deep p-0.5 ring-1 ring-inset ring-line", className)}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.id)}
            className={cx(
              "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors",
              on ? "bg-raised text-text shadow-sm ring-1 ring-line" : "text-muted hover:text-text",
            )}
          >
            {o.label}
            {o.count !== undefined && <span className={cx("tabular-nums", on ? o.tone ?? "text-muted" : "text-faint")}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Method({ method }: { method: string }) {
  const color: Record<string, string> = {
    GET: "text-ok",
    HEAD: "text-ok",
    POST: "text-ice",
    PUT: "text-warn",
    PATCH: "text-warn",
    DELETE: "text-bad",
  };
  return <span className={cx("font-code text-[12px] font-medium", color[method] ?? "text-muted")}>{method}</span>;
}

export function Code({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cx("font-code text-[13px] break-all", className)}>{children}</span>;
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="mb-6 flex gap-6 border-b border-line">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          type="button"
          aria-selected={value === tab.id}
          onClick={() => onChange(tab.id)}
          className={cx(
            "-mb-px border-b-2 pb-2.5 text-sm transition-colors",
            value === tab.id ? "border-ice text-text" : "border-transparent text-muted hover:text-text",
          )}
        >
          {tab.label}
          {tab.count !== undefined && <span className="ml-1.5 text-faint">{tab.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-sm text-muted">
      <span>
        Page {page} of {pages}
      </span>
      <div className="flex gap-2">
        <Button disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <Button disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </nav>
  );
}

/** Table cell classes shared by every list. */
export const th = "px-3 py-2.5 text-left text-[11px] font-medium tracking-wide text-faint uppercase first:pl-0 last:pr-0";
export const td = "px-3 py-3 align-middle first:pl-0 last:pr-0";
/** Edge-to-edge table cells for tables inside a flush Card. */
export const thFlush = "bg-deep/60 px-3 py-2.5 text-left text-[11px] font-medium tracking-wide text-faint uppercase first:pl-5 last:pr-5";
export const tdFlush = "px-3 py-3 align-middle first:pl-5 last:pr-5";
export const row = "border-t border-line";

/** Endpoint names are either "GET /path" (shown as code) or a readable summary from the API's docs. */
export function EndpointName({ name, className, title }: { name: string; className?: string; title?: boolean }) {
  return /^([A-Z]+ )?\//.test(name) ? (
    <span className={cx("font-code break-all", title ? "text-[1.35rem] font-medium" : "text-[13px]", className)}>{name}</span>
  ) : (
    <span className={className}>{name}</span>
  );
}

// --- Icons -------------------------------------------------------------------------------
// A small hand-drawn set: 1.6 px strokes on a 20 px grid, so they sit with the type.

const ICONS = {
  overview: "M3 10.5h3l2-5 4 10 2-5h3",
  projects: "M3.5 6.5h13v9h-13zM3.5 6.5l1.5-2.5h4l1.5 2.5",
  incidents: "M10 3.5l7 12.5H3zM10 8.5v3.5M10 14.2v.1",
  settings: "M4 6h7M15 6h1M4 14h1M9 14h7M13 4v4M7 12v4",
  system: "M3.5 4.5h13v8h-13zM7 16h6M10 12.5V16",
  pulse: "M2.5 10h3.5l2-4.5 3.5 9 2-4.5h4",
  chevron: "M8 5l5 5-5 5",
  back: "M12 5l-5 5 5 5",
  alert: "M10 3.5l7 12.5H3zM10 8.5v3.5M10 14.2v.1",
  info: "M10 17a7 7 0 100-14 7 7 0 000 14zM10 9v4.5M10 6.5v.1",
  check: "M4.5 10.5l3.5 3.5 7.5-8",
  signout: "M8 4H4.5v12H8M12 6.5L15.5 10 12 13.5M15.5 10H8",
  refresh: "M15.5 8A6 6 0 004.6 7M4.5 12a6 6 0 0010.9 1M4.5 3.5V7H8M15.5 16.5V13H12",
  monitors: "M3 4.5h14v4.5H3zM3 11h14v4.5H3zM6 6.75h.1M6 13.25h.1M9 6.75h5M9 13.25h5",
  search: "M9 15a6 6 0 100-12 6 6 0 000 12zM13.5 13.5L17 17",
  clock: "M10 17a7 7 0 100-14 7 7 0 000 14zM10 6.5V10l2.5 1.5",
  bolt: "M11 2.5L4.5 11h5l-1 6.5L15 9h-5z",
  sun: "M10 13.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM10 2.5V4M10 16v1.5M2.5 10H4M16 10h1.5M4.7 4.7l1.06 1.06M14.24 14.24l1.06 1.06M4.7 15.3l1.06-1.06M14.24 5.76l1.06-1.06",
  moon: "M16.5 12.2A6.5 6.5 0 017.8 3.5a6.75 6.75 0 108.7 8.7z",
  shield: "M10 2.5l6 2.5v4.5c0 3.7-2.6 6.4-6 8-3.4-1.6-6-4.3-6-8V5zM7.2 10l2 2 3.8-4",
  users: "M7.5 9.5a3 3 0 100-6 3 3 0 000 6zM2.5 16.5c0-2.8 2.2-4.5 5-4.5s5 1.7 5 4.5M13 3.8a3 3 0 010 5.4M15 12.3c1.6.6 2.5 2 2.5 4.2",
  activity: "M3 4.5h14M3 10h9M3 15.5h11M15.5 13l2 2.5-2 2.5",
  mail: "M3 5h14v10H3zM3.5 5.5L10 11l6.5-5.5",
  plus: "M10 4v12M4 10h12",
  report: "M4 16V9M8.7 16V4M13.3 16v-5M18 16V7M2.5 16.5h16",
  close: "M5 5l10 10M15 5L5 15",
  edit: "M12.5 4.5l3 3L7 16H4v-3l8.5-8.5zM10.5 6.5l3 3",
  trash: "M4 6h12M8 6V4h4v2M5.5 6l1 10h7l1-10M9 9v4.5M11 9v4.5",
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={cx("size-[18px]", className)}>
      <path d={ICONS[name]} />
    </svg>
  );
}
