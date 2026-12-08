"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "acronyms-theme";

function subscribeTheme(callback: () => void) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

function getThemeSnapshot(): boolean {
  return document.documentElement.classList.contains("dark");
}

function getServerThemeSnapshot(): boolean | null {
  return null;
}

function applyTheme(nextDark: boolean) {
  const root = document.documentElement;
  root.classList.add("theme-switching");
  root.classList.toggle("dark", nextDark);
  void root.offsetHeight;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      root.classList.remove("theme-switching");
    });
  });
}

export default function ThemeToggle() {
  const isDark = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );

  useEffect(() => {
    const mql = window.matchMedia("(prefers-color-scheme: dark)");

    const handleMediaChange = (event: MediaQueryListEvent) => {
      let stored: string | null = null;
      try {
        stored = localStorage.getItem(STORAGE_KEY);
      } catch {
        // Ignore storage read errors; fall back to system preference.
      }
      if (stored === "dark" || stored === "light") return;
      applyTheme(event.matches);
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      const nextDark =
        event.newValue === "dark" ||
        (event.newValue !== "light" && mql.matches);
      applyTheme(nextDark);
    };

    mql.addEventListener("change", handleMediaChange);
    window.addEventListener("storage", handleStorage);
    return () => {
      mql.removeEventListener("change", handleMediaChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const handleToggle = () => {
    const nextDark = !document.documentElement.classList.contains("dark");
    applyTheme(nextDark);
    try {
      localStorage.setItem(STORAGE_KEY, nextDark ? "dark" : "light");
    } catch {
      // Ignore storage write errors (e.g. private browsing).
    }
  };

  const label =
    isDark === null
      ? "Toggle color theme"
      : isDark
        ? "Switch to light mode"
        : "Switch to dark mode";

  return (
    <button
      type="button"
      id="theme-toggle-btn"
      onClick={handleToggle}
      aria-label={label}
      title={label}
      className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-600 hover:bg-slate-50 hover:text-[#2a4d69] dark:border-white/12 dark:bg-[#15202b] dark:text-slate-300 dark:hover:bg-[#1d2c3b] dark:hover:text-[#81b29a] transition-[background-color,border-color,color,transform,scale] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-2 dark:focus-visible:ring-[#81b29a]/50 dark:focus-visible:ring-offset-[#0e151d]"
    >
      <span
        className="relative flex h-4 w-4 items-center justify-center"
        aria-hidden="true"
      >
        <span
          data-theme-icon=""
          className="absolute inset-0 flex items-center justify-center transition-[opacity,filter,scale] duration-300 ease-[cubic-bezier(0.2,0,0,1)] opacity-0 scale-[0.25] blur-[4px] dark:opacity-100 dark:scale-100 dark:blur-[0px]"
        >
          <Sun className="h-4 w-4" />
        </span>
        <span
          data-theme-icon=""
          className="flex items-center justify-center transition-[opacity,filter,scale] duration-300 ease-[cubic-bezier(0.2,0,0,1)] opacity-100 scale-100 blur-[0px] dark:opacity-0 dark:scale-[0.25] dark:blur-[4px]"
        >
          <Moon className="h-4 w-4" />
        </span>
      </span>
    </button>
  );
}
