"use client";

import { ClipboardCheck, Download, FileText, Kanban, Moon, RotateCcw, Sun } from "lucide-react";
import { useState } from "react";
import { BacklogTab } from "@/components/BacklogTab";
import { EvalTab } from "@/components/EvalTab";
import { ExportTab } from "@/components/ExportTab";
import { PrdTab } from "@/components/PrdTab";
import { Badge, Button, cardClass } from "@/components/ui";
import { EMPTY_WORKSPACE, getStats, useWorkspace } from "@/lib/workspace";

const TABS = [
  { id: "prd", label: "PRD Generator", icon: FileText },
  { id: "backlog", label: "Sprint Backlog", icon: Kanban },
  { id: "eval", label: "AI Eval Rubric", icon: ClipboardCheck },
  { id: "export", label: "Export", icon: Download },
] as const;

function toggleTheme() {
  const dark = document.documentElement.classList.toggle("dark");
  try {
    localStorage.setItem("theme", dark ? "dark" : "light");
  } catch {
    // The theme still applies for this visit.
  }
}

export default function Home() {
  const { ws, update } = useWorkspace();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("prd");
  const [resetCount, setResetCount] = useState(0);
  const stats = getStats(ws.tasks, ws.evals);

  function reset() {
    if (!confirm("Clear the pitch, PRD, backlog and evals?")) return;
    update(() => EMPTY_WORKSPACE);
    setResetCount((count) => count + 1);
    setTab("prd");
  }

  const panels = {
    prd: <PrdTab ws={ws} update={update} onSprintReady={() => setTab("backlog")} />,
    backlog: <BacklogTab ws={ws} update={update} />,
    eval: <EvalTab ws={ws} update={update} />,
    export: <ExportTab ws={ws} />,
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold sm:text-xl">PRD-to-Sprint & Eval Workspace</h1>
          <p className="text-sm text-ink-soft">Your work clears when you refresh or close the page. Export it to keep a copy.</p>
        </div>
        <div className="flex">
          <Button variant="ghost" className="px-2" aria-label="Clear workspace" title="Clear workspace" onClick={reset}>
            <RotateCcw className="size-4" aria-hidden />
          </Button>
          <Button variant="ghost" className="px-2" aria-label="Toggle theme" title="Toggle theme" onClick={toggleTheme}>
            <Moon className="size-4 dark:hidden" aria-hidden />
            <Sun className="hidden size-4 dark:block" aria-hidden />
          </Button>
        </div>
      </header>

      <dl className={`${cardClass} grid grid-cols-2 gap-4 p-4 lg:grid-cols-4`}>
        <Stat label="Total story points">{stats.totalPoints}</Stat>
        <Stat label="Completed points">{stats.donePoints}</Stat>
        <Stat label="Priority breakdown">
          <span className="flex flex-wrap gap-1.5 pt-1.5">
            <Badge tone="red">P0 {stats.priorities.P0}</Badge>
            <Badge tone="amber">P1 {stats.priorities.P1}</Badge>
            <Badge tone="gray">P2 {stats.priorities.P2}</Badge>
          </span>
        </Stat>
        <Stat label="Eval pass rate">{stats.passRate === null ? "–" : `${stats.passRate}%`}</Stat>
      </dl>

      <div role="tablist" aria-label="Workspace" className="flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            onClick={() => setTab(id)}
            className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium -outline-offset-2 ${
              tab === id ? "border-accent text-ink" : "border-transparent text-ink-soft hover:text-ink"
            }`}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      <main>
        {
          // Panels stay mounted so an AI call keeps its loading state when you switch tabs.
          TABS.map(({ id }) => (
            <div key={`${id}-${resetCount}`} id={`panel-${id}`} role="tabpanel" aria-labelledby={`tab-${id}`} hidden={tab !== id}>
              {panels[id]}
            </div>
          ))
        }
      </main>
    </div>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-ink-soft">{label}</dt>
      <dd className="text-2xl font-semibold tabular-nums">{children}</dd>
    </div>
  );
}
