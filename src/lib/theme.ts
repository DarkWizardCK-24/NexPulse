"use client";

import { useSyncExternalStore } from "react";
import { THEME_KEY as KEY } from "./theme-script";

export type Theme = "light" | "dark";

const read = (): Theme => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  // Follow the system setting until the person picks a theme themselves.
  const system = matchMedia("(prefers-color-scheme: light)");
  const onSystem = () => {
    if (!localStorage.getItem(KEY)) document.documentElement.dataset.theme = system.matches ? "light" : "dark";
  };
  system.addEventListener("change", onSystem);
  return () => {
    observer.disconnect();
    system.removeEventListener("change", onSystem);
  };
}

export function useTheme(): { theme: Theme; toggle: () => void } {
  const theme = useSyncExternalStore(subscribe, read, () => "dark" as Theme);
  return {
    theme,
    toggle: () => {
      const next: Theme = theme === "light" ? "dark" : "light";
      localStorage.setItem(KEY, next);
      document.documentElement.dataset.theme = next;
    },
  };
}
