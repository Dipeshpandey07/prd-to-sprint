"use client";

import { Check, Copy, Download } from "lucide-react";
import { useState } from "react";
import { toCsv, toJson, toMarkdown } from "@/lib/export";
import type { Workspace } from "@/lib/schemas";
import { Button, cardClass, EmptyState, ErrorBanner } from "./ui";

const FORMATS = [
  { ext: "md", name: "Markdown", detail: "PRD, backlog and eval report", mime: "text/markdown", build: toMarkdown },
  { ext: "json", name: "JSON", detail: "PRD, backlog and eval report", mime: "application/json", build: toJson },
  { ext: "csv", name: "CSV", detail: "Tickets only", mime: "text/csv", build: toCsv },
];

export function ExportTab({ ws }: { ws: Workspace }) {
  const [active, setActive] = useState(FORMATS[0]);
  const [copied, setCopied] = useState("");
  const [error, setError] = useState("");

  if (!ws.prd && ws.tasks.length === 0) {
    return <EmptyState title="Nothing to export yet">Generate a PRD or add a ticket first.</EmptyState>;
  }

  const slug =
    (ws.prd?.title ?? "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "sprint";

  async function copy(format: (typeof FORMATS)[number]) {
    setError("");
    try {
      await navigator.clipboard.writeText(format.build(ws));
      setCopied(format.ext);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      setError("The browser blocked clipboard access. Use Download instead.");
    }
  }

  function download(format: (typeof FORMATS)[number]) {
    // The BOM makes Excel read the CSV as UTF-8.
    const content = (format.ext === "csv" ? "\uFEFF" : "") + format.build(ws);
    const url = URL.createObjectURL(new Blob([content], { type: `${format.mime};charset=utf-8` }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug}.${format.ext}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="space-y-4">
      <ErrorBanner message={error} />
      <div className="grid gap-4 md:grid-cols-3">
        {FORMATS.map((format) => (
          <section key={format.ext} className={`${cardClass} p-4`}>
            <h2 className="font-semibold">
              {format.name} <span className="font-normal text-ink-soft">.{format.ext}</span>
            </h2>
            <p className="mb-4 text-sm text-ink-soft">{format.detail}</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => copy(format)}>
                {copied === format.ext ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                {copied === format.ext ? "Copied" : "Copy"}
              </Button>
              <Button onClick={() => download(format)}>
                <Download className="size-4" aria-hidden /> Download
              </Button>
              <Button variant="ghost" aria-pressed={active.ext === format.ext} onClick={() => setActive(format)}>
                Preview
              </Button>
            </div>
          </section>
        ))}
      </div>
      <section className={`${cardClass} p-4`}>
        <h2 className="mb-3 text-sm font-semibold">{active.name} preview</h2>
        <pre className="max-h-[32rem] overflow-auto text-xs break-words whitespace-pre-wrap">{active.build(ws)}</pre>
      </section>
    </div>
  );
}
