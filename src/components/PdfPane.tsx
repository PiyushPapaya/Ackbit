"use client";
import { useEffect, useRef, useState } from "react";
import type { TextItem } from "@/lib/evidence/match";
import type { LoadedPdf } from "@/lib/evidence/pdf";

/** Page 0 means that nothing on screen points to a page. */
export interface PdfTarget { page: number; items?: TextItem[]; quote?: string; }

export function PdfPane({ pdf, target, onPage, onOpen, error }: {
  pdf: LoadedPdf | null; target: PdfTarget; onPage: (page: number) => void; onOpen: (f: File) => void; error?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const page = pdf ? Math.min(Math.max(target.page, 1), pdf.text.length) : target.page;
  useEffect(() => {
    if (pdf && width > 0 && canvas.current) return pdf.render(page, canvas.current, width);
  }, [pdf, page, width]);

  // Runs again once the page is drawn at its final height.
  useEffect(() => {
    const t = setTimeout(() => mark.current?.scrollIntoView({ block: "center" }), 150);
    return () => clearTimeout(t);
  }, [target, width]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex min-h-12 items-center gap-2 border-b border-line px-4 py-1.5">
        <span className="min-w-0 truncate">{pdf ? pdf.name : "Datasheet"}</span>
        {pdf && (
          <span className="ml-auto flex shrink-0 items-center gap-2">
            <button className="btn px-2" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>‹</button>
            <span className="tabular-nums">{page} of {pdf.text.length}</span>
            <button className="btn px-2" aria-label="Next page" disabled={page >= pdf.text.length} onClick={() => onPage(page + 1)}>›</button>
          </span>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-4">
        <div ref={box} className="relative">
          {pdf ? (
            <>
              <canvas ref={canvas} className="block w-full bg-white" aria-label={`Page ${page} of the datasheet`} />
              {target.items?.map((it, i) => (
                <div key={i} ref={i === 0 ? mark : undefined} aria-hidden
                  className="absolute bg-[#ffd83b] opacity-45 mix-blend-multiply"
                  style={{
                    left: `${it.x * 100 - 0.4}%`, top: `${it.y * 100 - 0.2}%`,
                    width: `${it.w * 100 + 0.8}%`, height: `${it.h * 100 + 0.6}%`,
                  }} />
              ))}
            </>
          ) : (
            <div className="space-y-4">
              {target.page > 0 && <p>This value should be on <strong>page {target.page}</strong> of the PDF.</p>}
              {target.quote && <blockquote className="border border-line bg-bg px-3 py-2 font-mono text-sm">{target.quote}</blockquote>}
              <p className="text-muted">Open the datasheet to compare. It stays in your browser.</p>
              <label className="btn focus-within:outline-2 focus-within:outline-offset-2">
                Open PDF
                <input type="file" accept="application/pdf" className="sr-only"
                  onChange={(e) => { if (e.target.files?.[0]) onOpen(e.target.files[0]); }} />
              </label>
              {error && <p role="alert" className="text-error">{error}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
