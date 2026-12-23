"use client";

import { ArrowRight, FileText, Sparkles } from "lucide-react";
import { useState } from "react";
import { MAX_PITCH, type Prd, type SprintTask, type Workspace } from "@/lib/schemas";
import { errorText, postJson, type Update } from "@/lib/workspace";
import { Button, cardClass, ErrorBanner, Field, inputClass, LinesField, Skeleton, TextArea } from "./ui";

const SAMPLE_PITCH = `Support agents at mid-size SaaS companies spend the first few minutes of every escalated ticket reading a long thread just to work out what the customer wants.

I want an AI "Ticket Brief" panel inside our helpdesk. When an agent opens a ticket, it shows a 3-line summary, the customer's sentiment, what has already been tried, and a suggested next step with links to the help-center articles it used. The agent can edit it, or mark it wrong with one click.

It must never invent a refund policy or promise something we don't offer. If it isn't confident, it should say so instead of guessing. English only at first. We have a small team and want a beta with 5 customers in about two weeks.`;

const LIST_FIELDS = [
  ["goals", "Goals"],
  ["inScope", "In scope"],
  ["outOfScope", "Out of scope"],
  ["risks", "Risks"],
] as const;

export function PrdTab({
  ws,
  update,
  onSprintReady,
}: {
  ws: Workspace;
  update: Update;
  onSprintReady: () => void;
}) {
  const [busy, setBusy] = useState<"prd" | "sprint" | null>(null);
  const [error, setError] = useState("");
  const { prd, pitch } = ws;

  const editPrd = (change: Partial<Prd>) =>
    update((prev) => (prev.prd ? { prd: { ...prev.prd, ...change, updatedAt: new Date().toISOString() } } : {}));

  async function generatePrd() {
    if (prd && !confirm("Replace the current PRD, including your edits?")) return;
    setBusy("prd");
    setError("");
    try {
      const data = await postJson<{ prd: Prd }>("/api/prd", { pitch });
      update(() => ({ prd: data.prd }));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  }

  async function generateSprint() {
    if (!prd) return;
    const clean = (items: string[]) => items.map((item) => item.trim()).filter(Boolean);
    const approved = {
      ...prd,
      goals: clean(prd.goals),
      inScope: clean(prd.inScope),
      outOfScope: clean(prd.outOfScope),
      risks: clean(prd.risks),
    };
    const missing = [
      !approved.title.trim() && "Title",
      !approved.problemStatement.trim() && "Problem statement",
      !approved.targetUser.trim() && "Target user",
      ...LIST_FIELDS.map(([key, label]) => approved[key].length === 0 && label),
    ].filter(Boolean);
    if (missing.length) {
      setError(`Fill in these fields before generating the sprint: ${missing.join(", ")}.`);
      return;
    }
    if (ws.tasks.length && !confirm("Replace the current backlog? Its tickets and eval cases will be removed.")) return;

    setBusy("sprint");
    setError("");
    try {
      const data = await postJson<{ tasks: SprintTask[] }>("/api/sprint", {
        prd: approved,
        sprintWeeks: ws.sprintWeeks,
        teamSize: ws.teamSize,
      });
      update(() => ({ tasks: data.tasks, evals: [] }));
      onSprintReady();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <section className={`${cardClass} space-y-4 p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Rough pitch</h2>
          <Button onClick={() => update(() => ({ pitch: SAMPLE_PITCH }))} disabled={busy !== null}>
            <FileText className="size-4" aria-hidden /> Try Sample Pitch
          </Button>
        </div>
        <TextArea
          aria-label="Rough pitch"
          className="min-h-64"
          maxLength={MAX_PITCH}
          disabled={busy !== null}
          placeholder="Describe the user, their problem, and what you want to build. Rough notes are fine."
          value={pitch}
          onChange={(event) => update(() => ({ pitch: event.target.value }))}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs tabular-nums text-ink-soft">
            {pitch.length.toLocaleString("en-US")} / {MAX_PITCH.toLocaleString("en-US")}
          </span>
          <Button
            variant="primary"
            loading={busy === "prd"}
            disabled={busy !== null || pitch.trim().length < 20}
            onClick={generatePrd}
          >
            {busy !== "prd" && <Sparkles className="size-4" aria-hidden />}
            {busy === "prd" ? "Writing PRD…" : prd ? "Regenerate PRD" : "Generate PRD"}
          </Button>
        </div>
        {!prd && <ErrorBanner message={error} />}
      </section>

      {busy === "prd" ? (
        <Skeleton label="Structuring your pitch into a PRD…" rows={7} />
      ) : !prd ? (
        <section className={`${cardClass} p-5 text-sm text-ink-soft`}>
          <h2 className="mb-2 font-semibold text-ink">Your PRD appears here</h2>
          <p>
            You get a title, problem statement, target user, goals, scope and risks. Edit anything, then approve it to
            generate the sprint.
          </p>
        </section>
      ) : (
        <section className={`${cardClass} space-y-4 p-5`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold">PRD</h2>
            <span className="text-xs text-ink-soft">Updated {new Date(prd.updatedAt).toLocaleString()}</span>
          </div>
          <Field label="Title">
            <input
              className={inputClass}
              value={prd.title}
              disabled={busy !== null}
              onChange={(event) => editPrd({ title: event.target.value })}
            />
          </Field>
          <Field label="Problem statement">
            <TextArea
              value={prd.problemStatement}
              disabled={busy !== null}
              onChange={(event) => editPrd({ problemStatement: event.target.value })}
            />
          </Field>
          <Field label="Target user">
            <TextArea
              value={prd.targetUser}
              disabled={busy !== null}
              onChange={(event) => editPrd({ targetUser: event.target.value })}
            />
          </Field>
          <div className="grid gap-4 md:grid-cols-2">
            {LIST_FIELDS.map(([key, label]) => (
              <LinesField
                key={key}
                label={label}
                value={prd[key]}
                disabled={busy !== null}
                onChange={(value) => editPrd({ [key]: value })}
              />
            ))}
          </div>

          <div className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
            <Field label="Sprint length">
              <select
                className={inputClass}
                value={ws.sprintWeeks}
                disabled={busy !== null}
                onChange={(event) => update(() => ({ sprintWeeks: event.target.value === "1" ? 1 : 2 }))}
              >
                <option value={1}>1 week</option>
                <option value={2}>2 weeks</option>
              </select>
            </Field>
            <Field label="Team size">
              <select
                className={inputClass}
                value={ws.teamSize}
                disabled={busy !== null}
                onChange={(event) => update(() => ({ teamSize: Number(event.target.value) }))}
              >
                {Array.from({ length: 20 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1}
                  </option>
                ))}
              </select>
            </Field>
            <Button
              variant="primary"
              className="ml-auto"
              loading={busy === "sprint"}
              disabled={busy !== null}
              onClick={generateSprint}
            >
              {busy === "sprint" ? "Planning sprint…" : "Approve & Generate Sprint"}
              {busy !== "sprint" && <ArrowRight className="size-4" aria-hidden />}
            </Button>
          </div>
          <ErrorBanner message={error} />
        </section>
      )}
    </div>
  );
}
