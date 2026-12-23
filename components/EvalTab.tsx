"use client";

import { AlertTriangle, CheckCircle2, Gavel, Plus, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { STATUS_LABELS } from "@/lib/export";
import { EVAL_CATEGORIES, EVAL_STATUSES, type EvalCase, type GeneratedCase, type Workspace } from "@/lib/schemas";
import { errorText, getStats, nextId, postJson, type Update } from "@/lib/workspace";
import { Badge, Button, cardClass, EmptyState, ErrorBanner, EVAL_TONE, Field, inputClass, Skeleton, TextArea } from "./ui";

type Verdict = Pick<EvalCase, "status" | "score" | "notes">;

export function EvalTab({ ws, update }: { ws: Workspace; update: Update }) {
  const { tasks, evals } = ws;
  const [selected, setSelected] = useState("");
  const [generating, setGenerating] = useState(false);
  const [judging, setJudging] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [caseErrors, setCaseErrors] = useState<Record<string, string>>({});

  const task = tasks.find((item) => item.id === selected) ?? tasks[0];
  const stats = getStats(tasks, evals);

  const editCase = (id: string, change: Partial<EvalCase>) =>
    update((prev) => ({ evals: prev.evals.map((item) => (item.id === id ? { ...item, ...change } : item)) }));

  // Changing what was judged makes the old verdict meaningless.
  const editContent = (id: string, change: Partial<EvalCase>) =>
    editCase(id, { ...change, status: "pending", score: null, notes: "" });

  const addCases = (taskId: string, cases: GeneratedCase[]) =>
    update((prev) => {
      const next = [...prev.evals];
      for (const item of cases) {
        next.push({ ...item, id: nextId("E", next), taskId, actualOutput: "", status: "pending", score: null, notes: "" });
      }
      return { evals: next };
    });

  async function generateCases() {
    if (!task) return;
    setGenerating(true);
    setError("");
    try {
      const data = await postJson<{ cases: GeneratedCase[] }>("/api/eval", {
        action: "generate",
        task: { title: task.title, userStory: task.userStory, acceptanceCriteria: task.acceptanceCriteria },
      });
      addCases(task.id, data.cases);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setGenerating(false);
    }
  }

  async function judge(item: EvalCase) {
    setJudging((prev) => [...prev, item.id]);
    setCaseErrors((prev) => ({ ...prev, [item.id]: "" }));
    try {
      const { category, inputPrompt, expectedCriteria, actualOutput } = item;
      const verdict = await postJson<Verdict>("/api/eval", {
        action: "judge",
        category,
        inputPrompt,
        expectedCriteria,
        actualOutput,
      });
      editCase(item.id, verdict);
    } catch (err) {
      setCaseErrors((prev) => ({ ...prev, [item.id]: errorText(err) }));
    } finally {
      setJudging((prev) => prev.filter((id) => id !== item.id));
    }
  }

  if (tasks.length === 0) {
    return (
      <EmptyState title="Evals need a ticket">
        Every eval case is linked to a ticket. Generate a sprint or add a ticket first.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-4">
      <section className={`${cardClass} flex flex-wrap items-center gap-x-6 gap-y-3 p-4`} aria-label="Eval summary">
        <div>
          <p className="text-sm text-ink-soft">Pass rate</p>
          <p className="text-2xl font-semibold tabular-nums">{stats.passRate === null ? "–" : `${stats.passRate}%`}</p>
        </div>
        <p className="text-sm text-ink-soft">
          {stats.passed} passed of {stats.judged} judged
          <br />
          {stats.totalEvals - stats.judged} pending
        </p>
        <div className="sm:ml-auto">
          {stats.failingP0.length > 0 ? (
            <Badge tone="red">
              <AlertTriangle className="size-4" aria-hidden />
              Not ready to ship: failing P0 {stats.failingP0.map((item) => item.id).join(", ")}
            </Badge>
          ) : stats.readyToShip ? (
            <Badge tone="green">
              <CheckCircle2 className="size-4" aria-hidden /> Ready to ship: all P0 cases pass
            </Badge>
          ) : (
            <Badge tone="amber">Not ready to ship: P0 cases still need a passing verdict</Badge>
          )}
        </div>
      </section>

      <section className={`${cardClass} flex flex-wrap items-end gap-3 p-4`}>
        <div className="min-w-0 flex-1 basis-60">
          <Field label="Ticket">
            <select
              className={inputClass}
              value={task?.id}
              disabled={generating}
              onChange={(event) => setSelected(event.target.value)}
            >
              {tasks.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.id} ({item.priority}) {item.title}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Button variant="primary" loading={generating} onClick={generateCases}>
          {!generating && <Sparkles className="size-4" aria-hidden />}
          {generating ? "Writing cases…" : "Generate cases"}
        </Button>
        <Button
          disabled={generating}
          onClick={() => task && addCases(task.id, [{ category: "Accuracy", inputPrompt: "", expectedCriteria: "" }])}
        >
          <Plus className="size-4" aria-hidden /> Add case
        </Button>
        <div className="w-full empty:hidden">
          <ErrorBanner message={error} />
        </div>
      </section>

      {generating && <Skeleton label="Writing eval cases for this ticket…" rows={3} />}
      {evals.length === 0 && !generating && (
        <EmptyState title="No eval cases yet">
          Generate cases for a ticket, paste in what your AI feature actually returned, then run the judge.
        </EmptyState>
      )}

      {evals.map((item) => {
        const linked = tasks.find((entry) => entry.id === item.taskId);
        const busy = judging.includes(item.id);
        const canJudge = item.actualOutput.trim() !== "" && item.expectedCriteria.trim() !== "";
        return (
          <article key={item.id} aria-label={`Eval case ${item.id}`} className={`${cardClass} space-y-4 p-4`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">{item.id}</span>
              <Badge tone={EVAL_TONE[item.status]}>{STATUS_LABELS[item.status]}</Badge>
              {linked?.priority === "P0" && <Badge tone="red">P0</Badge>}
              <span className="min-w-0 text-sm break-words text-ink-soft">
                {linked ? `${linked.id} ${linked.title}` : "No linked ticket"}
              </span>
              <Button
                variant="danger"
                className="ml-auto px-2"
                aria-label={`Delete ${item.id}`}
                disabled={busy}
                onClick={() =>
                  confirm(`Delete eval case ${item.id}?`) &&
                  update((prev) => ({ evals: prev.evals.filter((entry) => entry.id !== item.id) }))
                }
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Input prompt">
                <TextArea
                  disabled={busy}
                  value={item.inputPrompt}
                  onChange={(event) => editContent(item.id, { inputPrompt: event.target.value })}
                />
              </Field>
              <Field label="Expected criteria">
                <TextArea
                  disabled={busy}
                  value={item.expectedCriteria}
                  onChange={(event) => editContent(item.id, { expectedCriteria: event.target.value })}
                />
              </Field>
              <Field label="Actual output">
                <TextArea
                  disabled={busy}
                  placeholder="Paste what your feature returned"
                  value={item.actualOutput}
                  onChange={(event) => editContent(item.id, { actualOutput: event.target.value })}
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 items-end gap-3 md:grid-cols-[10rem_10rem_6rem_minmax(0,1fr)_auto]">
              <Field label="Category">
                <select
                  className={inputClass}
                  disabled={busy}
                  value={item.category}
                  onChange={(event) => editContent(item.id, { category: event.target.value as EvalCase["category"] })}
                >
                  {EVAL_CATEGORIES.map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
              </Field>
              <Field label="Status">
                <select
                  className={inputClass}
                  disabled={busy}
                  value={item.status}
                  onChange={(event) => editCase(item.id, { status: event.target.value as EvalCase["status"] })}
                >
                  {EVAL_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {STATUS_LABELS[status]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Score">
                <select
                  className={inputClass}
                  disabled={busy}
                  value={item.score ?? ""}
                  onChange={(event) =>
                    editCase(item.id, { score: event.target.value ? Number(event.target.value) : null })
                  }
                >
                  <option value="">–</option>
                  {[1, 2, 3, 4, 5].map((score) => (
                    <option key={score}>{score}</option>
                  ))}
                </select>
              </Field>
              <Field label="Notes">
                <TextArea
                  rows={1}
                  className="min-h-9"
                  disabled={busy}
                  value={item.notes}
                  onChange={(event) => editCase(item.id, { notes: event.target.value })}
                />
              </Field>
              <Button
                variant="primary"
                className="col-span-2 md:col-span-1"
                loading={busy}
                disabled={!canJudge}
                title={canJudge ? undefined : "Add expected criteria and an actual output first"}
                onClick={() => judge(item)}
              >
                {!busy && <Gavel className="size-4" aria-hidden />}
                {busy ? "Judging…" : "Run judge"}
              </Button>
            </div>
            <ErrorBanner message={caseErrors[item.id] ?? ""} />
          </article>
        );
      })}
    </div>
  );
}
