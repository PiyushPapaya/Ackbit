"use client";
import { useEffect, useState } from "react";
import { buildZip, type GenFile } from "@/lib/zip";

function save(name: string, data: BlobPart) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function CodePanel({ files, zipName, onDownload }: { files: GenFile[]; zipName: string; onDownload: () => void }) {
  const [active, setActive] = useState(0);
  const [html, setHtml] = useState<{ file: GenFile; html: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const file = files[active];

  useEffect(() => {
    let alive = true;
    const lang = file.name.endsWith(".json") ? "json" : "c";
    import("shiki")
      .then(({ codeToHtml }) => codeToHtml(file.content, {
        lang, themes: { light: "github-light-high-contrast", dark: "github-dark-high-contrast" }, defaultColor: "light-dark()",
      }))
      .then((h) => { if (alive) setHtml({ file, html: h }); });
    return () => { alive = false; };
  }, [file]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-2xl font-semibold">Generated files</h2>
        <button className="btn" onClick={() => navigator.clipboard.writeText(file.content).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}>
          {copied ? "Copied" : "Copy file"}
        </button>
        <button className="btn btn-main" onClick={async () => { save(zipName, (await buildZip(files)) as BlobPart); onDownload(); }}>Download all</button>
      </div>
      <div className="flex flex-wrap gap-2">
        {files.map((f, i) => (
          <button key={f.name} aria-pressed={i === active} onClick={() => setActive(i)}
            className={`btn font-mono text-sm font-normal ${i === active ? "border-ink bg-select" : ""}`}>{f.name}</button>
        ))}
      </div>
      <div className="overflow-x-auto rounded-[3px] border border-line bg-panel font-mono text-[13px] leading-relaxed [&_pre]:!bg-transparent [&_pre]:p-4">
        {html?.file === file ? <div dangerouslySetInnerHTML={{ __html: html.html }} /> : <pre>{file.content}</pre>}
      </div>
    </div>
  );
}
