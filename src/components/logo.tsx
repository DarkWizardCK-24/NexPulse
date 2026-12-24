/**
 * The NexPulse logo: a heartbeat that draws an "N" and ends in a green live dot,
 * the latest check. The same drawing is in app/icon.svg, apple-icon.png and
 * favicon.ico; keep them in step if it changes.
 *
 * The tile is a CSS gradient rather than an SVG one, so the mark can appear
 * several times on a page (or inside hidden markup) without gradient-id clashes.
 */
export function LogoMark({ className = "size-8", live = false }: { className?: string; live?: boolean }) {
  return (
    <span
      aria-hidden
      className={`relative inline-grid shrink-0 place-items-center rounded-[25%] bg-linear-to-br from-[#6aa9ff] to-[#2459e0] shadow-sm shadow-[#2459e0]/30 ${className}`}
    >
      <svg viewBox="0 0 64 64" className="size-full overflow-visible">
        <path d="M9 38h7l7-21 14 27 6.5-19" fill="none" stroke="#fff" strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" />
        {live && <circle cx="45" cy="21" r="6.5" fill="#34c77b" className="logo-live" />}
        <circle cx="45" cy="21" r="6.5" fill="#34c77b" stroke="#fff" strokeWidth={3} />
      </svg>
    </span>
  );
}

/** The mark with the "NexPulse" wordmark beside it. */
export function Logo({ size = "md", live = false }: { size?: "md" | "lg"; live?: boolean }) {
  return (
    <span className={`flex items-center font-semibold tracking-[-0.025em] ${size === "lg" ? "gap-3 text-[1.25rem]" : "gap-2.5 text-[1.05rem]"}`}>
      <LogoMark className={size === "lg" ? "size-9" : "size-7"} live={live} />
      <span>
        Nex<span className="text-ice">Pulse</span>
      </span>
    </span>
  );
}
