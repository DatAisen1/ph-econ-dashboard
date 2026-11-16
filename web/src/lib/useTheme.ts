"use client";

import { useSyncExternalStore } from "react";

// Theme preference: "auto" (follow OS, no localStorage entry), or an
// explicit "light"/"dark" the user picked via ThemeToggle. Applies the
// choice by setting/removing data-theme on <html> - globals.css keys
// off that attribute, falling back to the media query when absent.
//
// localStorage is an external store, so this uses useSyncExternalStore
// (hydration-safe: the server snapshot is always "auto"), with a custom
// event for same-tab updates (the native "storage" event only fires in
// OTHER tabs).
export type ThemePreference = "auto" | "light" | "dark";

const EVENT = "ph-econ-theme-change";

function readStorage(): ThemePreference {
  try {
    const stored = localStorage.getItem("theme");
    return stored === "light" || stored === "dark" ? stored : "auto";
  } catch {
    return "auto";
  }
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(EVENT, callback);
  };
}

export function useThemePreference(): {
  preference: ThemePreference;
  setPreference: (next: ThemePreference) => void;
} {
  const preference = useSyncExternalStore(subscribe, readStorage, () => "auto" as const);

  function setPreference(next: ThemePreference) {
    try {
      if (next === "auto") localStorage.removeItem("theme");
      else localStorage.setItem("theme", next);
    } catch {
      // storage unavailable (private mode etc.) - the attribute below
      // still applies the pick for this session
    }
    if (next === "auto") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = next;
    window.dispatchEvent(new Event(EVENT));
  }

  return { preference, setPreference };
}
