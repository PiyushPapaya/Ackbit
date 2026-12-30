"use client";

/** Follows the system until the user picks a side. The choice is restored by the script in layout.tsx. */
export function ThemeToggle() {
  function toggle() {
    const root = document.documentElement;
    const dark = getComputedStyle(root).colorScheme === "dark"
      || (getComputedStyle(root).colorScheme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
    root.dataset.theme = dark ? "light" : "dark";
    try { localStorage.setItem("ackbit:theme", root.dataset.theme); } catch { /* private mode */ }
  }
  return (
    <button className="btn px-2" onClick={toggle} aria-label="Switch between light and dark">
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden><circle cx="9" cy="9" r="7" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M9 2a7 7 0 0 1 0 14z" fill="currentColor" /></svg>
    </button>
  );
}
