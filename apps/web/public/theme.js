// Runs before first paint so a stored theme never flashes; the key matches src/app/theme.ts.
try {
  const theme = localStorage.getItem("quiet-render:theme");
  if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
} catch {}
