"use client";
import { useEffect, useState } from "react";
import { Landing, type Progress } from "@/components/Landing";
import { Review } from "@/components/Review";
import { count } from "@/lib/count";
import { openPdf, type LoadedPdf } from "@/lib/evidence/pdf";
import { startHistory, type History } from "@/lib/review/history";
import { parseExport, parseReview, saveReview, useSavedReview } from "@/lib/review/storage";
import type { ProviderName } from "@/lib/llm/types";
import type { RegisterMap } from "@/lib/schema/registerMap";

export default function Home() {
  const [history, setHistory] = useState<History | null>(null);
  const [pdf, setPdf] = useState<LoadedPdf | null>(null);
  const [pdfError, setPdfError] = useState("");
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState("");
  const [unsaved, setUnsaved] = useState(false);
  const [provider, setProvider] = useState<ProviderName>("gemini");
  const [apiKey, setApiKey] = useState("");
  const saved = useSavedReview();

  function open(map: RegisterMap, withPdf: LoadedPdf | null = null) {
    setHistory(startHistory(map)); setPdf(withPdf); setPdfError(""); setError("");
  }

  function update(make: (h: History) => History) {
    if (!history) return;
    const next = make(history);
    setHistory(next);
    setUnsaved(!saveReview(next.map));
  }

  // Edits are saved as they happen. Warn only when the browser refused to store them.
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  async function loadPdf(file: File) {
    setPdfError("");
    try { setPdf(await openPdf(file)); } catch { setPdfError("This PDF could not be opened."); }
  }

  async function handleFile(file: File) {
    setError("");
    if (file.name.endsWith(".json")) {
      const map = parseExport(await file.text());
      if (map) open(map); else setError("This is not a file saved by Ackbit.");
      return;
    }
    setProgress({ phase: "reading", found: 0, name: file.name });
    try {
      const loading = openPdf(file).catch(() => null);
      const map = await extract(file, provider, apiKey, (p) => setProgress({ ...p, name: file.name }));
      count("datasheet_extracted", map);
      // Known only from the review this browser still holds.
      const previous = parseReview(saved);
      if (previous && previous.device.name !== map.device.name) count("second_chip", map);
      saveReview(map);
      open(map, await loading);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setProgress(null);
    }
  }

  if (history) {
    return <Review history={history} onHistory={update} pdf={pdf} onOpenPdf={loadPdf} pdfError={pdfError} onClose={() => setHistory(null)} />;
  }
  return (
    <Landing progress={progress} error={error} saved={parseReview(saved)} provider={provider} apiKey={apiKey}
      onProvider={setProvider} onKey={setApiKey} onFile={handleFile} onOpen={open} />
  );
}

/** Uploads the PDF and reads the server's event stream until the map arrives. */
async function extract(file: File, provider: string, apiKey: string, onProgress: (p: Omit<Progress, "name">) => void): Promise<RegisterMap> {
  const body = new FormData();
  body.append("pdf", file);
  body.append("provider", provider);
  if (apiKey) body.append("apiKey", apiKey);
  const res = await fetch("/api/extract", { method: "POST", body }).catch(() => { throw new Error("The server could not be reached."); });
  // Vercel rejects request bodies above 4.5 MB before our route runs.
  if (res.status === 413) throw new Error("This PDF is too large for the server. The limit is about 4 MB.");
  // Problems found before the extraction starts come back as plain JSON.
  if (!res.headers.get("content-type")?.includes("text/event-stream")) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error ?? "The extraction failed.");
  }
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) throw new Error("The connection ended before the extraction was finished.");
    const frames = (buffer + value).split("\n\n");
    buffer = frames.pop()!;
    for (const frame of frames) {
      const event = JSON.parse(frame.replace(/^data: /, ""));
      if (event.phase === "done") return event.map;
      if (event.phase === "error") throw new Error(event.error);
      onProgress({ phase: event.phase, found: event.registersFound ?? 0 });
    }
  }
}
