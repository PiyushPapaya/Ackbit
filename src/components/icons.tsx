/** The data line during the ninth clock pulse: high, pulled low, high again. It also reads as a check mark. */
export function Mark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" aria-hidden className={`shrink-0 ${className}`}>
      <path d="M2.5 9H9l5 14 9-14h6.5" />
    </svg>
  );
}

const PATHS = {
  undo: "M3 6h6.5a3.5 3.5 0 0 1 0 7H6M3 6l3-3M3 6l3 3",
  redo: "M13 6H6.5a3.5 3.5 0 0 0 0 7H10M13 6l-3-3M13 6l-3 3",
  search: "M11 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM10 10l3.5 3.5",
  open: "M13 8A5 5 0 1 1 3 8a5 5 0 0 1 10 0Z",
  approved: "M1.5 5H4l3 7 4.5-7h3",
  warning: "M8 2.5 14.5 13.5h-13ZM8 6.5v3M8 11.5v.01",
  error: "M5.5 2.5h5l3 3v5l-3 3h-5l-3-3v-5ZM8 5v3.5M8 11v.01",
  device: "M4 4h8v8H4ZM6.5 4V1.5M9.5 4V1.5M6.5 14.5V12M9.5 14.5V12",
  steps: "M6 4h7.5M6 8h7.5M6 12h7.5M2.5 4v.01M2.5 8v.01M2.5 12v.01",
  more: "M3.5 8v.01M8 8v.01M12.5 8v.01",
  left: "M10 3 5 8l5 5",
  right: "m6 3 5 5-5 5",
  plus: "M8 3v10M3 8h10",
  minus: "M3 8h10",
};
export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={name === "more" ? 2.2 : 1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`size-4 shrink-0 ${className}`}>
      <path d={PATHS[name]} />
    </svg>
  );
}
