"use client";
import { useEffect, useState } from "react";
import { Icon, Mark } from "@/components/icons";

export interface Progress { phase: "reading" | "extracting" | "validating"; found: number; name: string; }

const PHASES: [Progress["phase"], string][] = [["reading", "Reading the datasheet"], ["extracting", "Extracting registers"], ["validating", "Checking the result"]];

function nextStep(error: string) {
  if (/too large/i.test(error)) return "Save only the pages with the register tables as a new PDF, then upload that.";
  if (/limit of/i.test(error)) return "Go back and enter your own API key next to the upload field, or try again in an hour.";
  if (/look like/i.test(error)) return "Upload the datasheet of one I²C or SPI chip. Reference manuals of microcontrollers do not work.";
  return "Try again, or go back and choose another provider or your own API key.";
}

/** Shows only what the server reports: the phase and how many registers it has seen. */
export function Extraction({ progress, error, onRetry, onBack }: {
  progress: Progress; error: string; onRetry: () => void; onBack: () => void;
}) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (error) return;
    const start = Date.now();
    const t = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(t);
  }, [error]);
  const at = PHASES.findIndex(([p]) => p === progress.phase);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-14 items-center gap-2 px-4 text-lg font-bold tracking-tight sm:px-6"><Mark className="size-6" />Ackbit</header>
      <main className="mx-auto grid w-full max-w-5xl flex-1 content-start gap-x-16 gap-y-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:py-20">
        <div className="space-y-6">
          <div className="space-y-1">
            <h1 role="status" className="text-2xl font-semibold tracking-tight">{error ? "The extraction stopped" : PHASES[at][1]}</h1>
            <p className="wrap-anywhere text-muted">{progress.name}</p>
          </div>
          {error ? (
            <>
              <div role="alert" className="space-y-1">
                <p className="flex gap-2 text-error"><Icon name="error" className="mt-0.5" />{error}</p>
                <p className="text-muted">{nextStep(error)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-main" onClick={onRetry}>Try again</button>
                <button className="btn" onClick={onBack}>Back to the start page</button>
              </div>
            </>
          ) : (
            <>
              <ol className="border-t border-line">
                {PHASES.map(([phase, label], i) => (
                  <li key={phase} aria-current={i === at ? "step" : undefined} className={`flex h-11 items-center gap-3 border-b border-line ${i === at ? "font-semibold" : "text-muted"}`}>
                    <Icon name={i < at ? "approved" : "open"} className={i === at ? "animate-pulse" : ""} />{label}
                    <span className="ml-auto text-xs font-normal text-muted">{i < at ? "done" : i === at ? "now" : ""}</span>
                  </li>
                ))}
              </ol>
              <p className="text-muted">
                <span className="font-mono text-sm text-ink">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span> so far. Large datasheets take a few minutes. Keep this tab open.
              </p>
              <button className="btn" onClick={onBack}>Cancel</button>
            </>
          )}
        </div>
        <section aria-label="Registers found" className="min-w-0">
          <h2 className="mb-3 flex justify-between font-semibold"><span>Registers found</span><span>{progress.found}</span></h2>
          {progress.found === 0
            ? <p className="border-t border-line pt-3 text-muted">{error ? "None before it stopped." : "They appear here as the model finds them."}</p>
            : (
              <ul aria-hidden className="grid grid-cols-2 gap-x-6 border-t border-line sm:grid-cols-3">
                {Array.from({ length: progress.found }, (_, i) => (
                  <li key={i} className="flex h-8 animate-enter items-center gap-3 border-b border-line">
                    <span className="h-2 w-7 rounded-full bg-control/60" /><span className="h-2 rounded-full bg-line" style={{ width: `${35 + ((i * 17) % 40)}%` }} />
                  </li>
                ))}
              </ul>
            )}
        </section>
      </main>
    </div>
  );
}
