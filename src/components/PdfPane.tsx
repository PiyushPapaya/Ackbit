"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import type { RegisterEvidence, TextItem } from "@/lib/evidence/match";
import type { LoadedPdf } from "@/lib/evidence/pdf";
import type { Register } from "@/lib/schema/registerMap";

/** Page 0 means that nothing on screen points to a page. */
export interface PdfTarget { page: number; items?: TextItem[]; quote?: string; }

const ZOOM = [1, 1.25, 1.5, 2, 3];
const place = (it: TextItem) => ({
  left: `${it.x * 100 - 0.4}%`, top: `${it.y * 100 - 0.2}%`, width: `${it.w * 100 + 0.8}%`, height: `${it.h * 100 + 0.6}%`,
});

/** What the map stores about the datasheet, shown while the PDF itself is not open. */
export function QuoteSheet({ name, register: r, field, hovered, onField, onHover }: {
  name: string; register: Register; field: number | null; hovered: number | null;
  onField: (field: number) => void; onHover: (field: number | null) => void;
}) {
  const pages = [...new Set([r.source.page, ...r.fields.flatMap((f) => f.source?.page ?? [])])];
  return (
    <div className="rounded-panel border border-line bg-panel px-5 pt-4 pb-5">
      <div className="mb-3 flex justify-between gap-4 border-b border-line pb-3 text-xs text-muted">
        <span className="truncate">Quotes from the {name} datasheet</span>
        <span className="shrink-0">{pages.length > 1 ? "Pages" : "Page"} {pages.join(", ")}</span>
      </div>
      <div className="font-mono text-sm wrap-anywhere">
        {r.source.quote && <p className="py-1 font-semibold">{r.source.quote}</p>}
        {r.reset_source?.quote && <p className="py-1">{r.reset_source.quote}</p>}
        {r.fields.map((f, j) => (f.source?.quote && !f.edited ? (
          <button key={j} type="button" aria-pressed={j === field} onClick={() => onField(j)} onMouseEnter={() => onHover(j)} onMouseLeave={() => onHover(null)}
            className={`-mx-1.5 block w-[calc(100%+12px)] rounded-[3px] px-1.5 py-1 text-left transition-colors duration-100 max-lg:min-h-11 ${
              j === field ? "bg-proof font-semibold text-on-proof" : j === hovered ? "bg-proof-weak" : ""}`}>{f.source.quote}</button>
        ) : (
          <p key={j} className="py-1 font-sans text-muted">{f.name}: {f.edited ? "edited by you" : "no quote"}</p>
        )))}
      </div>
    </div>
  );
}

export function PdfPane({ pdf, target, gap, device, register, evidence, field, hovered, onField, onHover, onPage, onOpen, error }: {
  pdf: LoadedPdf | null; target: PdfTarget;
  /** Why the selected value has no passage to show. */
  gap?: string;
  device: string; register?: Register; evidence?: RegisterEvidence; field: number | null; hovered: number | null;
  onField: (field: number) => void; onHover: (field: number | null) => void;
  onPage: (page: number) => void; onOpen: () => void; error?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(0);
  const [zoom, setZoom] = useState(0);
  const width = Math.floor(fit * ZOOM[zoom]);

  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setFit(Math.floor(e.contentRect.width)));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const page = pdf ? Math.min(Math.max(target.page, 1), pdf.text.length) : target.page;
  useEffect(() => {
    if (pdf && width > 0 && canvas.current) return pdf.render(page, canvas.current, width);
  }, [pdf, page, width]);

  // Runs again once the page is drawn at its final height.
  useEffect(() => {
    const t = setTimeout(() => mark.current?.scrollIntoView({ block: "center", inline: "center" }), 150);
    return () => clearTimeout(t);
  }, [target, width]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex min-h-14 shrink-0 items-center gap-1 px-5">
        <h2 className="mr-auto min-w-0 truncate font-semibold" title={pdf?.name}>{pdf ? pdf.name : "Datasheet"}</h2>
        {pdf ? (
          <>
            <button className="btn btn-icon btn-quiet" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}><Icon name="left" /></button>
            <span className="text-muted">{page} of {pdf.text.length}</span>
            <button className="btn btn-icon btn-quiet" aria-label="Next page" disabled={page >= pdf.text.length} onClick={() => onPage(page + 1)}><Icon name="right" /></button>
            <button className="btn btn-icon btn-quiet" aria-label="Zoom out" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)}><Icon name="minus" /></button>
            <button className="btn btn-icon btn-quiet" aria-label="Zoom in" disabled={zoom === ZOOM.length - 1} onClick={() => setZoom(zoom + 1)}><Icon name="plus" /></button>
            {zoom > 0 && <button className="btn btn-quiet px-1.5" onClick={() => setZoom(0)}>Fit</button>}
          </>
        ) : <button className="btn" onClick={onOpen}>Open PDF</button>}
      </div>
      {error && <p role="alert" className="px-5 pb-3 text-error">{error}</p>}
      {pdf && gap && <p className="flex gap-2 px-5 pb-3 text-warn"><Icon name="warning" className="mt-0.5" />{gap}</p>}
      <div className="min-h-0 flex-1 overflow-auto px-5 pb-5 [scrollbar-gutter:stable]">
        <div ref={box}>
          {pdf ? (
            <div className="relative isolate overflow-hidden rounded-[3px] ring-1 ring-line" style={{ width: width || undefined }}>
              <canvas ref={canvas} className="block w-full bg-white" aria-label={`Page ${page} of the datasheet`} />
              {target.items?.map((it, i) => (
                <div key={i} ref={i === 0 ? mark : undefined} aria-hidden className="absolute bg-proof mix-blend-multiply" style={place(it)} />
              ))}
              {/* The passage of every other field on this page previews and selects it. */}
              {evidence?.fields.map((e, j) => e.page === page && j !== field && e.items?.map((it, i) => (
                <div key={`${j}.${i}`} aria-hidden onClick={() => onField(j)} onMouseEnter={() => onHover(j)} onMouseLeave={() => onHover(null)}
                  className={`absolute cursor-pointer mix-blend-multiply ${j === hovered ? "bg-[#fff1ae]" : ""}`} style={place(it)} />
              )))}
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-muted">
                {register ? "No PDF open. These are the quotes stored in the map, not the original page." : "No PDF open."} A PDF you open here stays in your browser.
              </p>
              {register ? <QuoteSheet name={device} register={register} field={field} hovered={hovered} onField={onField} onHover={onHover} />
                : target.page > 0 && <p>See <strong>page {target.page}</strong> of the datasheet.{target.quote && <q className="mt-2 block font-mono text-sm">{target.quote}</q>}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
