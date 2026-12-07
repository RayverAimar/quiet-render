import { createPersistentStore, useStore } from "../lib/store";
import { useMediaQuery } from "../lib/useMediaQuery";

export type Theme = "light" | "dark";
type ThemeChoice = Theme | "system";

const CHOICES: readonly ThemeChoice[] = ["system", "light", "dark"];

// public/theme.js reads the same key before first paint.
const themeStore = createPersistentStore<ThemeChoice>(
  "quiet-render:theme",
  (raw) => CHOICES.find((choice) => choice === raw),
  () => "system",
);

function apply(choice: ThemeChoice): void {
  const root = document.documentElement;
  root.classList.add("theme-switching");
  if (choice === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", choice);
  // Reading a computed style flushes the new colours while transitions are still off.
  getComputedStyle(root).getPropertyValue("color");
  requestAnimationFrame(() => root.classList.remove("theme-switching"));
}

export function startTheme(): void {
  themeStore.subscribe(() => apply(themeStore.get()));
}

export function useTheme(): { readonly theme: Theme; readonly toggle: () => void } {
  const choice = useStore(themeStore);
  const system: Theme = useMediaQuery("(prefers-color-scheme: dark)") ? "dark" : "light";
  const theme = choice === "system" ? system : choice;
  return {
    theme,
    toggle() {
      const next: Theme = theme === "dark" ? "light" : "dark";
      // Landing back on the system's own theme resumes following it.
      themeStore.set(next === system ? "system" : next);
    },
  };
}
