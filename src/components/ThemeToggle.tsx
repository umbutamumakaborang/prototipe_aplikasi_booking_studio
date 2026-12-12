"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";

const THEME_EVENT = "rana-theme-change";

function subscribeTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

function getThemeSnapshot(): "light" | "dark" {
  try {
    const saved = window.localStorage.getItem("rana-theme");
    return saved === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function getServerThemeSnapshot(): "light" | "dark" {
  return "light";
}

function applyThemeToDocument(theme: "light" | "dark") {
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.classList.toggle("dark", theme === "dark");
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const isDark = theme === "dark";

  function toggleTheme() {
    const next = isDark ? "light" : "dark";
    try {
      window.localStorage.setItem("rana-theme", next);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
    applyThemeToDocument(next);
    window.dispatchEvent(new Event(THEME_EVENT));
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      onClick={toggleTheme}
      aria-label={isDark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
      title={isDark ? "Beralih ke mode terang" : "Beralih ke mode gelap"}
      className={`inline-flex min-h-[44px] items-center justify-center rounded-full px-1 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${className}`}
    >
      <span className="relative flex h-9 w-[66px] items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 shadow-[inset_0_1px_2px_rgba(15,23,42,0.08)] transition-colors duration-300">
        <span
          aria-hidden="true"
          className="flex w-full items-center justify-between px-1.5"
        >
          <Sun
            className={`h-3.5 w-3.5 transition-opacity duration-200 ${
              isDark
                ? "text-[var(--text-secondary)] opacity-60"
                : "text-[#0b3b60] opacity-0"
            }`}
          />
          <Moon
            className={`h-3.5 w-3.5 transition-opacity duration-200 ${
              isDark
                ? "text-[#38bdf8] opacity-0"
                : "text-[#475569] opacity-65"
            }`}
          />
        </span>

        <span
          aria-hidden="true"
          className={`absolute left-1 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg-surface)] shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
            isDark ? "translate-x-[28px]" : "translate-x-0"
          }`}
        >
          {isDark ? (
            <Moon className="h-3.5 w-3.5 text-[#38bdf8]" />
          ) : (
            <Sun className="h-3.5 w-3.5 text-[#0b3b60]" />
          )}
        </span>
      </span>
    </button>
  );
}
