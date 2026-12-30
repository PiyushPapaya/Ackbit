"use client";
import { useMemo, useRef, useState } from "react";
import { BitDiagram } from "@/components/BitDiagram";
import { ThemeToggle } from "@/components/ThemeToggle";
import { EXAMPLES } from "@/lib/examples";
import { PROVIDER_NAMES, type ProviderName } from "@/lib/llm/types";
import { codeForRegister } from "@/lib/review/code";
import type { RegisterMap } from "@/lib/schema/registerMap";

/** The offer is shown only when there is an address to answer it. */
const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
const REPO = "https://github.com/PiyushPapaya/Chipr";
const PROVIDERS: Record<ProviderName, string> = { gemini: "Google Gemini", anthropic: "Anthropic Claude", openai: "OpenAI" };

export interface Progress { phase: "reading" | "extracting" | "validating"; found: number; name: string; }

function LiveExample() {
  const map = EXAMPLES[0];
  const register = map.registers.find((r) => r.name === "Configuration")!;
  const [field, setField] = useState(register.fields.findIndex((f) => f.name === "AVG"));
  const code = useMemo(() => codeForRegister(map, register), [map, register]);
  const f = register.fields[field];
  const setter = code.filter((b) => b.field === field).at(-1);
  return (
    <div className="border border-line">
      <div className="border-b border-line px-4 py-3">
        <strong>TMP117, Configuration register.</strong> <span className="text-muted">Select a bit field.</span>
      </div>
      <div className="p-4"><BitDiagram register={register} width={16} selected={field} onSelect={setField} /></div>
      <div className="grid border-t border-line md:grid-cols-[2fr_3fr]">
        <div className="space-y-2 border-line p-4 max-md:border-b md:border-r">
          <p><strong>{f.name}</strong>, bits <span className="font-mono">{f.bits}</span>, {f.access}</p>
          <p className="text-muted">{f.description}.</p>
          <p>The datasheet says on page {f.source?.page}:</p>
          <blockquote className="border border-line bg-panel px-3 py-2 font-mono text-sm">{f.source?.quote}</blockquote>
        </div>
        <pre className="min-h-72 overflow-x-auto bg-panel p-4 font-mono text-[13px] leading-relaxed" tabIndex={0} aria-label="Generated C for this field">{setter?.text}</pre>
      </div>
    </div>
  );
}

export function Landing({ progress, error, saved, provider, apiKey, onProvider, onKey, onFile, onOpen }: {
  progress: Progress | null; error: string; saved: RegisterMap | null;
  provider: ProviderName; apiKey: string; onProvider: (p: ProviderName) => void; onKey: (k: string) => void;
  onFile: (f: File) => void; onOpen: (m: RegisterMap) => void;
}) {
  const [over, setOver] = useState(false);
  // Opening something else replaces the one saved review, so ask before that happens.
  const [pending, setPending] = useState<(() => void) | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const guard = (action: () => void) => {
    if (!saved) return action();
    setPending(() => action);
    dialog.current?.showModal();
  };

  return (
    <>
      <header className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-4 sm:px-6">
        <span className="text-lg font-bold">Ackbit</span>
        <a href={REPO} className="ml-auto underline-offset-2 hover:underline">Source code</a>
        <ThemeToggle />
      </header>

      <main className="mx-auto max-w-6xl space-y-20 px-4 pb-20 sm:px-6">
        <section className="grid items-start gap-10 pt-8 lg:grid-cols-[1fr_1fr] lg:pt-14">
          <div className="space-y-5">
            <h1 className="max-w-[16ch] text-4xl font-semibold tracking-tight text-balance sm:text-5xl">Check a C driver against its datasheet</h1>
            <p className="max-w-[52ch] text-lg text-muted">
              Upload the datasheet of an I²C or SPI chip. Ackbit proposes a register map and shows the passage
              behind each value. You approve it, then download the C code.
            </p>
            {saved && (
              <button className="btn btn-main" onClick={() => onOpen(saved)}>Continue with {saved.device.name || "your last chip"}</button>
            )}
            <div>
              <p className="mb-2">Open a prepared chip, no key needed:</p>
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((m) => (
                  <button key={m.device.name} className="btn" onClick={() => guard(() => onOpen(m))}>{m.device.name}</button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4 border border-line bg-panel p-4 sm:p-6" id="upload">
            {progress ? (
              <div role="status" className="flex min-h-44 flex-col justify-center gap-2">
                <p className="text-lg font-semibold">
                  {progress.phase === "reading" ? "Reading the datasheet" : progress.phase === "extracting" ? "Extracting registers" : "Checking the result"}
                </p>
                <p className="text-muted">{progress.name}{progress.found > 0 && `, ${progress.found} registers so far`}</p>
                <p className="text-muted">Large datasheets take a few minutes.</p>
              </div>
            ) : (
              <label
                onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
                onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) guard(() => onFile(f)); }}
                className={`flex min-h-44 cursor-pointer flex-col items-center justify-center gap-1 border border-dashed border-muted p-4 text-center focus-within:outline-2 focus-within:outline-offset-2 hover:border-ink ${over ? "bg-select" : "bg-bg"}`}>
                <span className="text-lg font-semibold">Choose a datasheet or drop it here</span>
                <span className="text-muted">PDF up to 4 MB, or a .ackbit.json file you saved earlier</span>
                <input type="file" accept="application/pdf,.json" className="sr-only"
                  onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) guard(() => onFile(f)); }} />
              </label>
            )}
            {error && <p role="alert" className="text-error">{error}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <label><span className="mb-1 block text-sm text-muted">Model provider</span>
                <select className="input" value={provider} onChange={(e) => onProvider(e.target.value as ProviderName)}>
                  {PROVIDER_NAMES.map((p) => <option key={p} value={p}>{PROVIDERS[p]}</option>)}
                </select>
              </label>
              <label><span className="mb-1 block text-sm text-muted">Your API key (optional)</span>
                <input className="input" type="password" autoComplete="off" value={apiKey} onChange={(e) => onKey(e.target.value)} />
              </label>
            </div>
            <p className="text-sm text-muted">
              The PDF goes to {PROVIDERS[provider]}. Ackbit does not store the PDF, the register map or your key.
              Do not upload confidential datasheets with the shared key: the provider may be allowed to use what it receives.
            </p>
          </div>
        </section>

        <section aria-label="Example"><LiveExample /></section>

        <section className="grid gap-10 md:grid-cols-3">
          <div className="space-y-2">
            <h2 className="text-xl font-semibold">What gets checked</h2>
            <p className="text-muted">Ackbit searches the PDF for each quote. It also finds overlapping fields, duplicate addresses and values that do not fit, without a model.</p>
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-semibold">What can still be wrong</h2>
            <p className="text-muted">The model can miss a register or misread a table. We have no accuracy figures to show yet, so compare every value before you use the code.</p>
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-semibold">What it costs</h2>
            <p className="text-muted">Nothing at the moment. With the shared key you can process 5 datasheets an hour. With your own key you pay your provider directly.</p>
          </div>
        </section>

        {CONTACT && (
          <section className="grid gap-6 border border-line p-4 sm:p-6 md:grid-cols-[3fr_2fr]" id="service">
            <div className="space-y-3">
              <h2 className="text-2xl font-semibold">Send your datasheet, get a checked driver</h2>
              <p className="max-w-[60ch] text-muted">
                For one I²C or SPI chip. A person compares every register, bit field and reset value with the datasheet.
                You get the C driver, the register map with page references, and a list of everything the datasheet leaves unclear.
              </p>
              <p className="max-w-[60ch] text-muted">
                The code is compiled with all warnings as errors and run against a simulated bus. A test on real hardware
                is included only if you send a board.
              </p>
            </div>
            <div className="space-y-3">
              <p className="text-lg font-semibold">From €250 per chip</p>
              <p className="text-muted">You get a fixed price and a date before any work starts. Write the part number and what you need the chip to do. Do not attach confidential files to the first email.</p>
              <a className="btn btn-main" href={`mailto:${CONTACT}?subject=${encodeURIComponent("Driver for ")}`}>Ask for a price</a>
            </div>
          </section>
        )}

        <p className="text-sm text-muted">
          This site counts page views, extractions, finished reviews and downloads, without cookies. It does not record which chip you work on.
        </p>
      </main>

      <dialog ref={dialog} className="m-auto w-[calc(100%-2rem)] max-w-md border border-line bg-bg p-6 text-ink backdrop:bg-black/50">
        <h2 className="text-xl font-semibold">Replace your current review?</h2>
        <p className="mt-2 text-muted">This browser keeps one review. Opening another chip deletes your work on {saved?.device.name}. To keep it, continue that review and download its files first.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn" onClick={() => dialog.current?.close()}>Cancel</button>
          <button className="btn btn-main" onClick={() => { dialog.current?.close(); pending?.(); }}>Replace it</button>
        </div>
      </dialog>
    </>
  );
}
