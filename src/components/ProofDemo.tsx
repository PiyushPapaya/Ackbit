"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { BitDiagram } from "@/components/BitDiagram";
import { QuoteSheet } from "@/components/PdfPane";
import { RegisterCode } from "@/components/RegisterCode";
import { EXAMPLES } from "@/lib/examples";
import { widthOf } from "@/lib/generate/model";
import { codeForRegister } from "@/lib/review/code";

const map = EXAMPLES[0];
const register = map.registers.find((r) => r.name === "Configuration")!;
const at = (name: string) => register.fields.findIndex((f) => f.name === name);

/** The review screen's own parts. The selection moves once by itself, from the bits to the quote to the code. */
export function ProofDemo({ onOpen }: { onOpen: () => void }) {
  const [shown, setShown] = useState({ bits: at("CONV"), quote: at("CONV"), code: at("CONV") });
  const [hovered, setHovered] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const code = useMemo(() => codeForRegister(map, register), []);

  useEffect(() => {
    const to = at("AVG");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const observer = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      observer.disconnect();
      const move = (part: Partial<typeof shown>, ms: number) => timers.current.push(setTimeout(() => setShown((s) => ({ ...s, ...part })), still ? 0 : ms));
      move({ bits: to }, 900);
      move({ quote: to }, 1200);
      move({ code: to }, 1500);
    }, { threshold: 0.6 });
    observer.observe(box.current!);
    const pending = timers.current;
    return () => { observer.disconnect(); pending.forEach(clearTimeout); };
  }, []);

  // From the first interaction on, the visitor is in control.
  const stop = () => timers.current.forEach(clearTimeout);
  const select = (f: number) => { stop(); setShown({ bits: f, quote: f, code: f }); };
  const hover = (f: number | null) => { stop(); setHovered(f); };
  const field = register.fields[shown.bits];

  return (
    <div className="overflow-hidden rounded-panel border border-line bg-panel shadow-[0_24px_60px_-32px_rgb(10_14_25/0.35)]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-3 sm:px-7">
        <h2 className="text-lg font-semibold"><span className="mr-3 font-mono text-sm font-medium text-muted">{register.address}</span>{map.device.name} {register.name}</h2>
        <p className="text-muted">Select a bit, a quote or a function.</p>
        <button className="btn ml-auto max-sm:w-full" onClick={onOpen}>Review this chip</button>
      </div>
      <div ref={box} className="px-4 pt-5 sm:px-7">
        <BitDiagram register={register} width={widthOf(map, register)} selected={shown.bits} hovered={hovered} onSelect={select} onHover={hover} />
        <p className="border-t border-line py-3"><strong className="font-semibold">{field.name}</strong> <span className="text-muted">bits {field.bits}. {field.description}.</span></p>
      </div>
      <div className="grid grid-cols-1 gap-5 px-4 pb-5 sm:px-7 sm:pb-7 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <QuoteSheet name={map.device.name} register={register} field={shown.quote} hovered={hovered} onField={select} onHover={hover} />
        <div className="flex max-h-90 flex-col lg:relative lg:max-h-none lg:[&>section]:absolute lg:[&>section]:inset-0">
          <RegisterCode map={map} register={register} code={code} selected={shown.code} hovered={hovered} onSelect={select} onHover={hover} />
        </div>
      </div>
    </div>
  );
}
