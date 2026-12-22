"use client";

import Link from "next/link";
import { useId } from "react";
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
  primary: "bg-ice text-ink hover:bg-[#a5e0ec] font-medium",
  quiet: "text-text ring-1 ring-inset ring-line hover:bg-raised",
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
        "inline-flex h-9 items-center justify-center gap-2 rounded-md px-3.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50",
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
      className={cx("inline-flex h-9 items-center justify-center rounded-md px-3.5 text-sm transition-colors", BUTTON[variant], className)}
    >
      {children}
    </Link>
  );
}

// --- Forms -----------------------------------------------------------------------------

const CONTROL =
  "w-full rounded-md bg-ink px-3 py-2 text-sm ring-1 ring-inset ring-line placeholder:text-faint focus:outline-none focus:ring-2 focus:ring-ice disabled:opacity-60";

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
          <Link href={back.href} className="mb-2 inline-block text-sm text-muted hover:text-text">
            {back.label}
          </Link>
        )}
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.01em] text-balance">{title}</h1>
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

export function Panel({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cx("rounded-lg bg-panel p-5 ring-1 ring-line", className)}>{children}</div>;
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
    info: "border-ice/60 text-text",
    error: "border-bad text-text",
    warn: "border-warn text-text",
    ok: "border-ok text-text",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cx("border-l-2 bg-panel px-4 py-3 text-sm", tones[tone], className)}>
      {children}
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line px-6 py-10 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mx-auto mt-1.5 max-w-[56ch] text-sm text-muted">{children}</div>}
      {action && <div className="mt-5 flex justify-center gap-2">{action}</div>}
    </div>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="py-12 text-center text-sm text-muted">
      {label}…
    </div>
  );
}

export function Figure({ label, value, tone, sub }: { label: string; value: React.ReactNode; tone?: string; sub?: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={cx("mt-1 text-2xl font-medium tracking-tight", tone)}>{value}</dd>
      {sub && <dd className="mt-0.5 text-xs text-faint">{sub}</dd>}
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
export const th = "px-3 py-2 text-left text-xs font-normal text-faint first:pl-0 last:pr-0";
export const td = "px-3 py-3 align-middle first:pl-0 last:pr-0";
export const row = "border-t border-line";

/** Endpoint names are either "GET /path" (shown as code) or a readable summary from the API's docs. */
export function EndpointName({ name, className, title }: { name: string; className?: string; title?: boolean }) {
  return /^([A-Z]+ )?\//.test(name) ? (
    <span className={cx("font-code break-all", title ? "text-[1.35rem] font-medium" : "text-[13px]", className)}>{name}</span>
  ) : (
    <span className={className}>{name}</span>
  );
}
