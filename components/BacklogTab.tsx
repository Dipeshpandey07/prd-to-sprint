"use client";

import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { STATUS_LABELS } from "@/lib/export";
import { PRIORITIES, STORY_POINTS, TASK_STATUSES, type SprintTask, type Workspace } from "@/lib/schemas";
import { nextId, type Update } from "@/lib/workspace";
import { Badge, Button, cardClass, EmptyState, Field, inputClass, LinesField, PRIORITY_TONE, TextArea } from "./ui";

export function BacklogTab({ ws, update }: { ws: Workspace; update: Update }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const { tasks } = ws;

  const editTask = (id: string, change: Partial<SprintTask>) =>
    update((prev) => ({ tasks: prev.tasks.map((task) => (task.id === id ? { ...task, ...change } : task)) }));

  function addTask() {
    const id = nextId("T", tasks);
    update((prev) => ({
      tasks: [
        {
          id,
          title: "New ticket",
          userStory: "",
          acceptanceCriteria: [],
          priority: "P1",
          storyPoints: 1,
          status: "backlog",
          dependencies: [],
        },
        ...prev.tasks,
      ],
    }));
    setEditingId(id);
  }

  function deleteTask(task: SprintTask) {
    const linked = ws.evals.filter((item) => item.taskId === task.id).length;
    const extra = linked ? ` Its ${linked} eval case(s) will be deleted too.` : "";
    if (!confirm(`Delete ${task.id}: ${task.title}?${extra}`)) return;
    update((prev) => ({
      tasks: prev.tasks
        .filter((item) => item.id !== task.id)
        .map((item) => ({ ...item, dependencies: item.dependencies.filter((dep) => dep !== task.id) })),
      evals: prev.evals.filter((item) => item.taskId !== task.id),
    }));
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">Sprint backlog</h2>
        <Button onClick={addTask}>
          <Plus className="size-4" aria-hidden /> Add ticket
        </Button>
      </div>

      {tasks.length === 0 ? (
        <EmptyState title="No tickets yet">Approve a PRD to generate a sprint, or add a ticket by hand.</EmptyState>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-4">
          {TASK_STATUSES.map((status) => {
            const column = tasks.filter((task) => task.status === status);
            const points = column.reduce((total, task) => total + task.storyPoints, 0);
            return (
              <section key={status} aria-label={STATUS_LABELS[status]} className="min-w-0 rounded-xl bg-muted p-3">
                <h3 className="mb-3 flex items-center justify-between text-sm font-semibold">
                  {STATUS_LABELS[status]}
                  <span className="font-normal tabular-nums text-ink-soft">
                    {column.length} · {points} pts
                  </span>
                </h3>
                <div className="space-y-3">
                  {column.length === 0 && <p className="py-3 text-center text-xs text-ink-soft">No tickets</p>}
                  {column.map((task) =>
                    editingId === task.id ? (
                      <TaskEditor
                        key={task.id}
                        task={task}
                        others={tasks.filter((item) => item.id !== task.id)}
                        onChange={(change) => editTask(task.id, change)}
                        onDone={() => setEditingId(null)}
                      />
                    ) : (
                      <TaskCard
                        key={task.id}
                        task={task}
                        onMove={(next) => editTask(task.id, { status: next })}
                        onEdit={() => setEditingId(task.id)}
                        onDelete={() => deleteTask(task)}
                      />
                    ),
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function TaskCard({
  task,
  onMove,
  onEdit,
  onDelete,
}: {
  task: SprintTask;
  onMove: (status: SprintTask["status"]) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const index = TASK_STATUSES.indexOf(task.status);
  return (
    <article className={`${cardClass} space-y-3 p-3`}>
      <div className="flex items-center gap-2">
        <Badge tone={PRIORITY_TONE[task.priority]}>{task.priority}</Badge>
        <span className="text-xs text-ink-soft">
          {task.id} · {task.storyPoints} {task.storyPoints === 1 ? "pt" : "pts"}
        </span>
        <span className="ml-auto flex">
          <Button variant="ghost" className="px-2" aria-label={`Edit ${task.id}`} onClick={onEdit}>
            <Pencil className="size-4" aria-hidden />
          </Button>
          <Button variant="danger" className="px-2" aria-label={`Delete ${task.id}`} onClick={onDelete}>
            <Trash2 className="size-4" aria-hidden />
          </Button>
        </span>
      </div>
      <h4 className="text-sm font-semibold break-words">{task.title || "Untitled ticket"}</h4>
      {task.userStory && <p className="text-sm break-words text-ink-soft">{task.userStory}</p>}
      {task.acceptanceCriteria.some((item) => item.trim()) && (
        <details className="text-sm">
          <summary className="cursor-pointer text-ink-soft">Acceptance criteria</summary>
          <ul className="mt-2 list-disc space-y-1 pl-4 break-words">
            {task.acceptanceCriteria
              .filter((item) => item.trim())
              .map((item, i) => (
                <li key={i}>{item}</li>
              ))}
          </ul>
        </details>
      )}
      {task.dependencies.length > 0 && (
        <p className="text-xs text-ink-soft">Depends on {task.dependencies.join(", ")}</p>
      )}
      <div className="flex items-center gap-1">
        <Button
          className="px-2"
          aria-label={`Move ${task.id} back`}
          disabled={index === 0}
          onClick={() => onMove(TASK_STATUSES[index - 1])}
        >
          <ChevronLeft className="size-4" aria-hidden />
        </Button>
        <select
          aria-label={`Status of ${task.id}`}
          className={`${inputClass} min-w-0 px-2 py-1.5`}
          value={task.status}
          onChange={(event) => onMove(event.target.value as SprintTask["status"])}
        >
          {TASK_STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
        </select>
        <Button
          className="px-2"
          aria-label={`Move ${task.id} forward`}
          disabled={index === TASK_STATUSES.length - 1}
          onClick={() => onMove(TASK_STATUSES[index + 1])}
        >
          <ChevronRight className="size-4" aria-hidden />
        </Button>
      </div>
    </article>
  );
}

function TaskEditor({
  task,
  others,
  onChange,
  onDone,
}: {
  task: SprintTask;
  others: SprintTask[];
  onChange: (change: Partial<SprintTask>) => void;
  onDone: () => void;
}) {
  return (
    <article className={`${cardClass} space-y-3 border-accent p-3`}>
      <Field label={`${task.id} title`}>
        <input
          autoFocus
          className={inputClass}
          value={task.title}
          onChange={(event) => onChange({ title: event.target.value })}
        />
      </Field>
      <Field label="User story">
        <TextArea value={task.userStory} onChange={(event) => onChange({ userStory: event.target.value })} />
      </Field>
      <LinesField
        label="Acceptance criteria"
        value={task.acceptanceCriteria}
        onChange={(acceptanceCriteria) => onChange({ acceptanceCriteria })}
      />
      <div className="grid grid-cols-2 gap-2">
        <Field label="Priority">
          <select
            className={inputClass}
            value={task.priority}
            onChange={(event) => onChange({ priority: event.target.value as SprintTask["priority"] })}
          >
            {PRIORITIES.map((priority) => (
              <option key={priority}>{priority}</option>
            ))}
          </select>
        </Field>
        <Field label="Points">
          <select
            className={inputClass}
            value={task.storyPoints}
            onChange={(event) => onChange({ storyPoints: Number(event.target.value) as SprintTask["storyPoints"] })}
          >
            {STORY_POINTS.map((points) => (
              <option key={points}>{points}</option>
            ))}
          </select>
        </Field>
      </div>
      {others.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">Dependencies ({task.dependencies.length})</summary>
          <div className="mt-2 space-y-1">
            {others.map((other) => (
              <label key={other.id} className="flex items-start gap-2">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={task.dependencies.includes(other.id)}
                  onChange={(event) =>
                    onChange({
                      dependencies: event.target.checked
                        ? [...task.dependencies, other.id]
                        : task.dependencies.filter((dep) => dep !== other.id),
                    })
                  }
                />
                <span className="min-w-0 break-words">
                  {other.id} {other.title}
                </span>
              </label>
            ))}
          </div>
        </details>
      )}
      <Button variant="primary" className="w-full" onClick={onDone}>
        Done
      </Button>
    </article>
  );
}
