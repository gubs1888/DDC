import { useLayoutEffect, useSyncExternalStore } from "react";

const system = window.matchMedia("(prefers-color-scheme: dark)");
const preference = "ddc:tab-theme";
const systemDark = () => system.matches;
function subscribe(change) {
  system.addEventListener("change", change);
  return () => system.removeEventListener("change", change);
}

// A tab-only hint keeps sign-in and reloads consistent while the account is locked.
export function tabTheme() {
  try {
    return sessionStorage.getItem(preference) || "System";
  } catch {
    return "System";
  }
}

function apply(dark) {
  document.documentElement.classList.toggle("dark", dark);
  document.querySelector('meta[name="theme-color"]').content = dark
    ? "#101113"
    : "#247A55";
}

export function initializeTheme() {
  const mode = tabTheme();
  apply(mode === "Dark" || (mode === "System" && systemDark()));
}

export function useTheme(mode) {
  const followsDark = useSyncExternalStore(subscribe, systemDark);
  const dark = mode === "Dark" || (mode === "System" && followsDark);
  useLayoutEffect(() => {
    apply(dark);
    try {
      sessionStorage.setItem(preference, mode);
    } catch {
      // Theme changes can still apply if browser storage is unavailable.
    }
  }, [dark, mode]);
  return dark;
}
