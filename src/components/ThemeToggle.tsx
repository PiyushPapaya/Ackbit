"use client";

/** Follows the system until the user picks a side. The choice is restored by the script in layout.tsx. */
export function toggleTheme() {
  const root = document.documentElement;
  const scheme = getComputedStyle(root).colorScheme;
  const dark = scheme === "dark" || (scheme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  root.dataset.theme = dark ? "light" : "dark";
  try { localStorage.setItem("ackbit:theme", root.dataset.theme); } catch { /* private mode */ }
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  return (
    <button className={`btn btn-icon ${className}`} onClick={toggleTheme} aria-label="Switch between light and dark">
      <svg viewBox="0 0 16 16" aria-hidden className="size-4"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor" /></svg>
    </button>
  );
}
