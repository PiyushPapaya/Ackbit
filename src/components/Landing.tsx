"use client";
import { useMemo, useRef, useState } from "react";
import { EvidenceLink } from "@/components/fields";
import { Icon, Mark } from "@/components/icons";
import { MapPattern } from "@/components/MapPattern";
import { ProofDemo } from "@/components/ProofDemo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { EXAMPLES } from "@/lib/examples";
import { generateFiles } from "@/lib/generate/generateFiles";
import { PROVIDER_NAMES, type ProviderName } from "@/lib/llm/types";
import type { RegisterMap } from "@/lib/schema/registerMap";

/** The offer is shown only when there is an address to answer it. */
const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
const REPO = "https://github.com/PiyushPapaya/Ackbit";
const PROVIDERS: Record<ProviderName, string> = { gemini: "Google Gemini", anthropic: "Anthropic Claude", openai: "OpenAI" };

const H2 = "text-[28px] leading-9 font-semibold tracking-tight text-balance sm:text-[32px] sm:leading-10";

/** Three steps, each with the part of the interface it is about. */
function Steps() {
  const map = EXAMPLES[0];
  const files = useMemo(() => generateFiles(map), [map]);
  const steps = [
    { title: "Upload the datasheet", text: "A model reads the PDF and proposes a register map. For each address, reset value and bit field it has to quote the datasheet.",
      piece: (
        <ul>{map.registers.slice(0, 4).map((r) => (
          <li key={r.name} className="flex h-9 items-center gap-3 border-b border-line last:border-0">
            <span className="font-mono text-xs text-muted">{r.address}</span><span className="font-semibold">{r.name}</span>
            <span className="ml-auto truncate font-mono text-xs text-muted max-sm:hidden">{r.source.quote}</span>
          </li>))}
        </ul>
      ) },
    { title: "Check and approve", text: "Ackbit searches the PDF for each quote and tells you what it found. You compare, correct and approve one register after the other.",
      piece: (
        <dl>{([["found", "The quote is on that page and names the value."], ["missing", "The quote is not in the PDF. Look at this one first."], ["edited", "You changed the value, so the quote no longer counts."]] as const).map(([status, text]) => (
          <div key={status} className="grid gap-x-4 border-b border-line py-2 last:border-0 sm:grid-cols-[8rem_1fr]">
            <dt><EvidenceLink evidence={{ status }} onShow={() => {}} /></dt><dd>{text}</dd>
          </div>))}
        </dl>
      ) },
    { title: "Download the C driver", text: "Fixed templates turn the approved map into C, in your browser. The same map always gives the same code.",
      piece: (
        <ul>{files.map((f) => (
          <li key={f.name} className="flex h-9 items-center justify-between border-b border-line last:border-0">
            <span className="font-mono text-sm">{f.name}</span><span className="text-xs text-muted">{f.content.trimEnd().split("\n").length} lines</span>
          </li>))}
        </ul>
      ) },
  ];
  return (
    <ol className="border-t border-line">
      {steps.map((s) => (
        <li key={s.title} className="grid gap-x-16 gap-y-4 border-b border-line py-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="space-y-1.5"><h3 className="text-lg font-semibold">{s.title}</h3><p className="max-w-[52ch] text-muted">{s.text}</p></div>
          <div className="min-w-0 self-start rounded-panel border border-line bg-panel px-4 py-1">{s.piece}</div>
        </li>
      ))}
    </ol>
  );
}

const CHECKED = [
  "Each quote is searched in the text of your PDF.",
  "Overlapping fields, duplicate addresses and values that do not fit are found by rules, without a model.",
  "Errors block the C code until you fix them.",
  "The driver gets an init function only when you approve every init step.",
  "Our tests compile generated C with all warnings as errors and run it against a simulated bus.",
];
const WRONG = [
  "The model can miss a register or misread a table.",
  "“Found” means that the quote is there and names the field. It does not prove the bit position.",
  "In our first benchmark the model found 195 of 238 registers. It left out 42 calibration registers of one chip.",
  "Nobody has compared the ten example maps with their datasheets by hand yet.",
  "Generated code has not been tested on real hardware yet.",
];

export function Landing({ error, saved, provider, apiKey, onProvider, onKey, onFile, onOpen }: {
  error: string; saved: RegisterMap | null;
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
  const openExample = () => guard(() => onOpen(EXAMPLES[0]));

  return (
    <>
      <header className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
        <span className="flex items-center gap-2 text-lg font-bold tracking-tight"><Mark className="size-6" />Ackbit</span>
        <a href={REPO} className="mr-3 ml-auto inline-flex min-h-11 items-center underline-offset-2 hover:underline">Source code</a>
        <ThemeToggle />
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <section className="pt-12 pb-12 sm:pt-20 sm:pb-14">
          <h1 className="max-w-[17ch] text-[40px] leading-[44px] font-semibold tracking-[-0.035em] text-balance sm:text-[64px] sm:leading-[66px]">See the datasheet line behind every value</h1>
          <p className="mt-5 max-w-[58ch] text-lg text-muted sm:text-[18px] sm:leading-7">
            Ackbit reads the datasheet of an I²C or SPI chip and proposes a register map. You approve it, then download the C driver.
          </p>
          <div className="mt-7 flex flex-wrap gap-2 [&_.btn]:h-11 [&_.btn]:px-4">
            {saved && <button className="btn btn-main" onClick={() => onOpen(saved)}>Continue with {saved.device.name || "your last chip"}</button>}
            <button className={`btn ${saved ? "" : "btn-main"}`} onClick={openExample}>Open an example</button>
            <a className="btn" href="#upload">Upload a datasheet</a>
          </div>
        </section>

        <ProofDemo onOpen={openExample} />

        <section className="pt-24 sm:pt-32">
          <h2 className={`${H2} mb-8`}>From the PDF to a driver you have checked</h2>
          <Steps />
        </section>

        <section className="pt-24 sm:pt-32">
          <h2 className={H2}>What is checked, and what can still be wrong</h2>
          <p className="mt-3 max-w-[62ch] text-lg text-muted">Ackbit makes checking faster. It does not replace it, so compare every value before you use the code.</p>
          <div className="mt-8 grid gap-x-16 gap-y-10 md:grid-cols-2">
            {([["Checked", CHECKED, "approved", "text-ok"], ["Can still be wrong", WRONG, "warning", "text-warn"]] as const).map(([title, items, icon, color]) => (
              <div key={title}>
                <h3 className="mb-2 text-lg font-semibold">{title}</h3>
                <ul className="border-t border-line">
                  {items.map((t) => <li key={t} className="flex gap-3 border-b border-line py-3"><Icon name={icon} className={`mt-0.5 ${color}`} />{t}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="pt-24 sm:pt-32">
          <h2 className={H2}>Open a chip, no key needed</h2>
          <p className="mt-3 max-w-[62ch] text-lg text-muted">Each column is a register, each solid block a bit field.</p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[...EXAMPLES].sort((a, b) => b.registers.length - a.registers.length).map((m) => (
              <li key={m.device.name} className={m.registers.length > 50 ? "sm:col-span-2" : ""}>
                <button onClick={() => guard(() => onOpen(m))}
                  className="flex h-full w-full flex-col gap-5 rounded-panel border border-line bg-panel p-5 text-left transition-colors duration-100 hover:border-control">
                  <span className="flex h-20 items-end"><MapPattern map={m} /></span>
                  <span><span className="block text-lg font-semibold">{m.device.name}</span>
                    <span className="text-muted">{m.device.vendor}, {m.device.bus === "I2C" ? "I²C" : "SPI"}, {m.registers.length} registers</span></span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section id="upload" className="grid scroll-mt-6 gap-x-16 gap-y-8 pt-24 sm:pt-32 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="space-y-3">
            <h2 className={H2}>Upload your datasheet</h2>
            <p className="text-muted">It is free at the moment. With the shared key you can process 5 datasheets an hour. With your own key you pay your provider directly.</p>
            <p className="text-muted">
              The PDF goes to {PROVIDERS[provider]}. Ackbit does not store the PDF, the register map or your key.
              Do not upload confidential datasheets with the shared key: the provider may be allowed to use what it receives.
            </p>
          </div>
          <div className="space-y-4">
            <label
              onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) guard(() => onFile(f)); }}
              className={`flex min-h-52 flex-col items-center justify-center gap-1 rounded-panel border border-dashed border-control p-4 text-center transition-colors duration-100 focus-within:outline-2 focus-within:outline-offset-2 hover:bg-raised ${over ? "bg-raised" : "bg-panel"}`}>
              <span className="text-lg font-semibold">Choose a datasheet or drop it here</span>
              <span className="text-muted">PDF up to 4 MB, or a .ackbit.json file you saved earlier</span>
              <input type="file" accept="application/pdf,.json" className="sr-only"
                onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) guard(() => onFile(f)); }} />
            </label>
            {error && <p role="alert" className="flex gap-2 text-error"><Icon name="error" className="mt-0.5" />{error}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <label><span className="mb-1 block text-xs text-muted">Model provider</span>
                <select className="input" value={provider} onChange={(e) => onProvider(e.target.value as ProviderName)}>
                  {PROVIDER_NAMES.map((p) => <option key={p} value={p}>{PROVIDERS[p]}</option>)}
                </select>
              </label>
              <label><span className="mb-1 block text-xs text-muted">Your API key (optional)</span>
                <input className="input" type="password" autoComplete="off" value={apiKey} onChange={(e) => onKey(e.target.value)} />
              </label>
            </div>
          </div>
        </section>

        {CONTACT && (
          <section className="mt-24 grid gap-x-16 gap-y-6 rounded-panel border border-line bg-panel p-5 sm:mt-32 sm:p-8 md:grid-cols-[3fr_2fr]" id="service">
            <div className="space-y-3">
              <h2 className="text-2xl font-semibold tracking-tight">Send your datasheet, get a checked driver</h2>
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
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-baseline gap-x-6 gap-y-2 px-4 py-8 text-muted sm:px-6">
          <p className="max-w-[75ch] flex-1 basis-80">This site counts page views, extractions, finished reviews and downloads, without cookies. It does not record which chip you work on.</p>
          <a href={REPO} className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">Source code</a>
          <a href={`${REPO}/blob/master/LICENSE`} className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">MIT licence</a>
        </div>
      </footer>

      <dialog ref={dialog} aria-labelledby="replace" className="menu m-auto w-[calc(100%-2rem)] max-w-md p-6 backdrop:bg-black/45">
        <h2 id="replace" className="text-lg font-semibold">Replace your current review?</h2>
        <p className="mt-2 text-muted">This browser keeps one review. Opening another chip deletes your work on {saved?.device.name}. To keep it, continue that review and run “Save map as JSON” from the command menu first.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn" onClick={() => dialog.current?.close()}>Cancel</button>
          <button className="btn btn-main" onClick={() => { dialog.current?.close(); pending?.(); }}>Replace it</button>
        </div>
      </dialog>
    </>
  );
}
