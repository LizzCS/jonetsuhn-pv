"use client";

import { useSyncExternalStore } from "react";

// true si la media query se cumple. En el servidor siempre es false,
// así la primera vista es la versión simple (sin efectos).
export function useMedia(query: string) {
  return useSyncExternalStore(
    (avisar) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", avisar);
      return () => m.removeEventListener("change", avisar);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export const SIN_MOVIMIENTO = "(prefers-reduced-motion: reduce)";
export const CON_MOVIMIENTO = "(prefers-reduced-motion: no-preference)";
