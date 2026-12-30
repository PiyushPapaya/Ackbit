"use client";
import { useEffect, useState } from "react";
import { buildZip, type GenFile } from "@/lib/zip";

export function save(name: string, data: BlobPart) {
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
      .then(({ codeToHtml }) => codeToHtml(file.content.trimEnd(), {
        lang, themes: { light: "github-light-high-contrast", dark: "github-dark-high-contrast" }, defaultColor: "light-dark()",
      }))
      .then((h) => { if (alive) setHtml({ file, html: h }); });
    return () => { alive = false; };
  }, [file]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-2xl font-semibold tracking-tight">Generated files</h2>
        <button className="btn" onClick={() => navigator.clipboard.writeText(file.content).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}>
          {copied ? "Copied" : "Copy file"}
        </button>
        <button className="btn btn-main" onClick={async () => { save(zipName, (await buildZip(files)) as BlobPart); onDownload(); }}>Download all</button>
      </div>
      <div className="overflow-hidden rounded-panel border border-line bg-bg">
        <div role="group" aria-label="Files" className="flex overflow-x-auto border-b border-line">
          {files.map((f, i) => (
            <button key={f.name} aria-pressed={i === active} onClick={() => setActive(i)}
              className={`flex h-10 shrink-0 items-center gap-2 border-r border-line px-3 font-mono text-xs -outline-offset-2 max-lg:h-11 ${i === active ? "bg-panel font-medium" : "text-muted hover:bg-raised"}`}>
              {f.name}<span className="font-sans font-normal text-muted">{f.content.trimEnd().split("\n").length} lines</span>
            </button>
          ))}
        </div>
        <div tabIndex={0} data-scroll aria-label={file.name} className="numbered overflow-x-auto font-mono text-xs leading-[19px] -outline-offset-2 [&_pre]:w-max [&_pre]:min-w-full [&_pre]:!bg-transparent [&_pre]:py-3 [&_pre]:pr-4">
          {html?.file === file ? <div dangerouslySetInnerHTML={{ __html: html.html }} />
            : <pre><code>{file.content.trimEnd().split("\n").map((l, i) => <span key={i} className="line">{l}{"\n"}</span>)}</code></pre>}
        </div>
      </div>
    </div>
  );
}
