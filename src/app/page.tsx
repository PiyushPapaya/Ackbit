"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Extraction, type Progress } from "@/components/Extraction";
import { Landing } from "@/components/Landing";
import { count } from "@/lib/count";
import { openPdf, type LoadedPdf } from "@/lib/evidence/pdf";
import { startHistory, type History } from "@/lib/review/history";
import { parseExport, parseReview, saveReview, useSavedReview } from "@/lib/review/storage";
import type { ProviderName } from "@/lib/llm/types";
import type { RegisterMap } from "@/lib/schema/registerMap";

// The start page is shown first and fetches the review screen afterwards.
const loadReview = () => import("@/components/Review").then((m) => m.Review);
const Review = dynamic(loadReview);

export default function Home() {
  const [history, setHistory] = useState<History | null>(null);
  const [pdf, setPdf] = useState<LoadedPdf | null>(null);
  const [pdfError, setPdfError] = useState("");
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState("");
  /** The datasheet that is being extracted, or whose extraction failed. */
  const [file, setFile] = useState<File | null>(null);
  const [unsaved, setUnsaved] = useState(false);
  const [provider, setProvider] = useState<ProviderName>("gemini");
  const [apiKey, setApiKey] = useState("");
  const saved = useSavedReview();
  const running = useRef<AbortController | null>(null);

  function open(map: RegisterMap, withPdf: LoadedPdf | null = null) {
    setHistory(startHistory(map)); setPdf(withPdf); setPdfError(""); setError("");
  }

  function update(make: (h: History) => History) {
    if (!history) return;
    const next = make(history);
    setHistory(next);
    setUnsaved(!saveReview(next.map));
  }

  useEffect(() => { void loadReview(); }, []);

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
    if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) {
      setError("This is not a PDF.");
      return;
    }
    const { signal } = (running.current = new AbortController());
    setFile(file);
    setProgress({ phase: "reading", found: 0, name: file.name });
    try {
      const loading = openPdf(file).catch(() => null);
      const map = await extract(file, provider, apiKey, signal, (p) => setProgress((old) => ({ ...p, found: p.found || (old?.found ?? 0), name: file.name })));
      const opened = await loading;
      if (signal.aborted) return;
      count("datasheet_extracted", map);
      // Known only from the review this browser still holds.
      const previous = parseReview(saved);
      if (previous && previous.device.name !== map.device.name) count("second_chip", map);
      saveReview(map);
      open(map, opened);
      setProgress(null);
    } catch (e) {
      if (!signal.aborted) setError((e as Error).message);
    }
  }

  if (history) {
    return <Review history={history} onHistory={update} pdf={pdf} onOpenPdf={loadPdf} pdfError={pdfError} onClose={() => setHistory(null)} />;
  }
  if (progress && file) {
    return <Extraction progress={progress} error={error} onRetry={() => handleFile(file)} onBack={() => { running.current?.abort(); setProgress(null); setError(""); }} />;
  }
  return (
    <Landing error={error} saved={parseReview(saved)} provider={provider} apiKey={apiKey}
      onProvider={setProvider} onKey={setApiKey} onFile={handleFile} onOpen={open} />
  );
}

/** Uploads the PDF and reads the server's event stream until the map arrives. */
async function extract(file: File, provider: string, apiKey: string, signal: AbortSignal, onProgress: (p: Omit<Progress, "name">) => void): Promise<RegisterMap> {
  const body = new FormData();
  body.append("pdf", file);
  body.append("provider", provider);
  if (apiKey) body.append("apiKey", apiKey);
  const res = await fetch("/api/extract", { method: "POST", body, signal }).catch(() => { throw new Error("The server could not be reached."); });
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
