"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";

const themeKey = "filekit-theme";
const themeEvent = "filekit-theme-change";

function getTheme() {
  const value = document.documentElement.dataset.theme;
  return value === "light" || value === "dark" ? value : "";
}

function subscribe(listener: () => void) {
  window.addEventListener(themeEvent, listener);
  return () => window.removeEventListener(themeEvent, listener);
}

function setTheme(value: "light" | "dark") {
  document.documentElement.dataset.theme = value;
  window.dispatchEvent(new Event(themeEvent));
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, getTheme, () => "");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(themeKey);
      if (saved === "light" || saved === "dark") setTheme(saved);
    } catch {
      // Theme selection also works in memory when storage is unavailable.
    }
  }, []);

  function toggle() {
    const dark = theme === "dark" || (!theme && matchMedia("(prefers-color-scheme: dark)").matches);
    const next = dark ? "light" : "dark";
    setTheme(next);
    try { localStorage.setItem(themeKey, next); } catch { /* The current page is already updated. */ }
  }

  return (
    <button className="icon-button" type="button" aria-label="Switch color theme" onClick={toggle}>
      {theme === "dark" ? <Sun size={19} aria-hidden="true" /> : <Moon size={19} aria-hidden="true" />}
    </button>
  );
}
