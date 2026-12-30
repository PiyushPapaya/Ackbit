import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PdfText } from "@/lib/evidence/match";

export interface LoadedPdf {
  name: string;
  text: PdfText;
  /** Draws a page at the given CSS width. Returns a function that cancels it. */
  render(page: number, canvas: HTMLCanvasElement, width: number): () => void;
}

export function readText(doc: PDFDocumentProxy, transform: (a: number[], b: number[]) => number[]): Promise<PdfText> {
  return Promise.all(
    Array.from({ length: doc.numPages }, async (_, i) => {
      const page = await doc.getPage(i + 1);
      const view = page.getViewport({ scale: 1 });
      const { items } = await page.getTextContent();
      return items.flatMap((it) => {
        if (!("str" in it) || !it.str.trim()) return [];
        const m = transform(view.transform, it.transform);
        const h = Math.hypot(m[2], m[3]);
        return [{ str: it.str, x: m[4] / view.width, y: (m[5] - h) / view.height, w: it.width / view.width, h: h / view.height }];
      });
    }),
  );
}

/** Opens a PDF in the browser. pdf.js is loaded on first use. */
export async function openPdf(file: File): Promise<LoadedPdf> {
  const { getDocument, GlobalWorkerOptions, Util } = await import("pdfjs-dist");
  GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const doc = await getDocument({ data: await file.arrayBuffer() }).promise;

  const text = await readText(doc, Util.transform);

  return {
    name: file.name,
    text,
    render(pageNo, canvas, width) {
      let cancel = () => {};
      let cancelled = false;
      doc.getPage(pageNo).then((page) => {
        if (cancelled) return;
        const scale = (width / page.getViewport({ scale: 1 }).width) * window.devicePixelRatio;
        const viewport = page.getViewport({ scale });
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const task = page.render({ canvas, viewport });
        cancel = () => task.cancel();
        task.promise.catch(() => {}); // rejects when cancelled by the next page
      });
      return () => { cancelled = true; cancel(); };
    },
  };
}
